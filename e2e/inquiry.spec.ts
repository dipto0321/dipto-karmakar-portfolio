import { expect, test } from "@playwright/test"

import { servicesPath, siteConfig } from "../content/site"

test.beforeEach(async ({ page }) => {
  await page.route("**/api/inquiries?widget", (route) =>
    route.fulfill({ json: { siteKey: "fixture" } })
  )
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'window.turnstile={render(el,options){options.callback("synthetic-token");return "id"},remove(){}}',
    })
  )
})

async function completeInquiry(page: import("@playwright/test").Page) {
  await page.getByLabel("Your name").fill("Synthetic Client")
  await page.getByLabel("Email address").fill("client@example.test")
  await page
    .getByLabel("What kind of help do you need?")
    .selectOption("modernization")
  await page
    .getByLabel("Tell me about the work")
    .fill("We need help improving our TypeScript product workflow.")
  await page
    .getByRole("checkbox", { name: /I agree that Dipto can store/i })
    .check()
}

test("secure inquiry submits accessible form data with an idempotency key", async ({
  page,
}) => {
  let submitted: Record<string, unknown> | undefined
  let idempotencyKey: string | undefined
  await page.route("**/api/inquiries", async (route) => {
    submitted = route.request().postDataJSON()
    idempotencyKey = route.request().headers()["idempotency-key"]
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, delivery: "sent" }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()

  await expect(
    page.getByRole("status").filter({ hasText: "notification was sent" })
  ).toBeVisible()
  expect(submitted).toMatchObject({
    name: "Synthetic Client",
    email: "client@example.test",
    service: "modernization",
    consent: true,
    "cf-turnstile-response": "synthetic-token",
  })
  expect(idempotencyKey).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  )
  await expect(page.getByLabel("Your name")).toHaveValue("")
})

test("server validation errors are associated with their fields", async ({
  page,
}) => {
  await page.route("**/api/inquiries", async (route) => {
    await route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        errors: { email: "Enter a valid email address." },
        message: "Review the highlighted fields.",
      }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()

  await expect(page.getByLabel("Email address")).toHaveAttribute(
    "aria-invalid",
    "true"
  )
  await expect(page.getByText("Enter a valid email address.")).toBeVisible()
  await expect(
    page.locator('form[aria-label="Secure client inquiry"] p[role="alert"]')
  ).toContainText("Review the highlighted fields")
})

test("stored inquiry remains recoverable when mail notification fails", async ({
  page,
}) => {
  const keys: string[] = []
  let attempts = 0
  await page.route("**/api/inquiries", async (route) => {
    keys.push(route.request().headers()["idempotency-key"])
    attempts += 1
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        delivery: attempts === 1 ? "needs_email" : "sent",
      }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()
  await expect(page.getByRole("status")).toContainText("Your inquiry is saved")
  await expect(
    page.getByRole("link", {
      name: siteConfig.contact.email.replace("mailto:", ""),
    })
  ).toBeVisible()

  await page.getByRole("button", { name: "Send inquiry" }).click()
  await expect(page.getByRole("status")).toContainText("notification was sent")
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBe(keys[1])
})

test("concurrent notification processing does not prompt for a duplicate email", async ({
  page,
}) => {
  await page.route("**/api/inquiries", async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, delivery: "pending" }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()

  await expect(page.getByRole("status")).toContainText(
    "notification is still processing"
  )
  await expect(page.getByRole("status")).toContainText(
    "wait before sending a duplicate"
  )
  await expect(page.getByLabel("Your name")).toHaveValue("Synthetic Client")
})

test("same idempotency key conflict directs the sender to email", async ({
  page,
}) => {
  await page.route("**/api/inquiries", async (route) => {
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        message: "Refresh the page before resubmitting this inquiry.",
      }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()
  await expect(
    page.locator('form[aria-label="Secure client inquiry"] p[role="alert"]')
  ).toContainText("Your earlier inquiry was saved")
  await expect(
    page.getByRole("link", {
      name: siteConfig.contact.email.replace("mailto:", ""),
    })
  ).toHaveAttribute(
    "href",
    `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
  )
})

test("storage failure keeps entries available and exposes direct email fallback", async ({
  page,
}) => {
  await page.route("**/api/inquiries", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        message: "The secure form is temporarily unavailable.",
      }),
    })
  })

  await page.goto(servicesPath)
  await completeInquiry(page)
  await page.getByRole("button", { name: "Send inquiry" }).click()

  await expect(
    page.locator('form[aria-label="Secure client inquiry"] p[role="alert"]')
  ).toContainText("secure form is temporarily unavailable")
  await expect(page.getByLabel("Your name")).toHaveValue("Synthetic Client")
  await expect(
    page.getByRole("link", {
      name: siteConfig.contact.email.replace("mailto:", ""),
    })
  ).toBeVisible()
})

test("privacy and retention details are linked from consent", async ({
  page,
}) => {
  await page.goto(servicesPath)
  await page
    .getByRole("link", { name: "privacy and retention details" })
    .click()
  await expect(page).toHaveURL("/privacy#client-inquiries")
  await expect(
    page.getByRole("heading", { name: "Client inquiries" })
  ).toBeVisible()
  await expect(page.getByText(/180-day retention period/)).toBeVisible()
})

test("no-JavaScript visitors get an explicit email fallback and no form POST", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto(servicesPath)
  const form = page.locator('form[aria-label="Secure client inquiry"]')
  await expect(form).not.toHaveAttribute("action", "/api/inquiries")
  await expect(form).not.toHaveAttribute("method", "post")
  await expect(
    form.getByRole("button", { name: "Send inquiry" })
  ).toHaveAttribute("type", "button")
  const fallback = page.locator("noscript").getByRole("link", {
    name: `Email ${siteConfig.contact.email.replace("mailto:", "")}`,
  })
  await expect(fallback).toHaveAttribute(
    "href",
    `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
  )
  await expect(
    page.getByText(/This secure form needs JavaScript/)
  ).toBeVisible()

  await expect(
    form.getByRole("button", { name: "Send inquiry" })
  ).toBeDisabled()
  expect(page.url()).not.toContain("?")
  expect(requests.some((url) => url.includes("/api/inquiries"))).toBe(false)
  await context.close()
})

test("disabled intake keeps direct email available", async ({ page }) => {
  await page.unroute("**/api/inquiries?widget")
  const response = page.waitForResponse("**/api/inquiries?widget")
  await page.goto(servicesPath)
  expect(await (await response).json()).toEqual({ siteKey: null })
  await expect(
    page.getByRole("button", { name: "Send inquiry" })
  ).toBeDisabled()
  await expect(
    page.getByText("The secure form is unavailable. Please email me directly.")
  ).toBeVisible()
})
