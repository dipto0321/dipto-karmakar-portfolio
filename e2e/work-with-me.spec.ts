import { expect, test } from "@playwright/test"

import { servicesPath, siteConfig } from "../content/site"

test("homepage calls to action lead to engineering services and cross-route navigation", async ({
  page,
}) => {
  await page.goto("/")
  const hero = page.getByRole("region", { name: "Introduction" })
  await expect(
    page
      .getByRole("region", { name: "Contact" })
      .getByRole("link", { name: "Explore my engineering services" })
  ).toHaveAttribute("href", servicesPath)
  await hero.getByRole("link", { name: "Work with me" }).click()
  await expect(page).toHaveURL(servicesPath)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Work with me"
  )
  await expect(page).toHaveTitle("Work with me | Dipto Karmakar")
  const canonical = new URL(servicesPath, siteConfig.siteUrl).href
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    canonical
  )
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    canonical
  )
  const sitemap = await page.request.get("/sitemap.xml")
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`)

  const nav = page.getByRole("navigation", { name: "Primary navigation" })
  await expect(nav.getByRole("link", { name: "Work with me" })).toHaveAttribute(
    "aria-current",
    "page"
  )
  await page.getByRole("link", { name: "Explore the Engineering Map" }).click()
  await expect(page).toHaveURL("/#engineering-map")
  await expect(
    page.getByRole("region", { name: "Engineering map" })
  ).toBeVisible()
  await nav.getByRole("link", { name: "Recruiter view" }).click()
  await nav.getByRole("link", { name: "Work with me" }).click()
  await expect(page).toHaveURL(servicesPath)
})

test("services show linked commercial experience and an independent case study", async ({
  page,
}) => {
  await page.goto(servicesPath)
  const services = page.getByRole("region", { name: "Engineering services" })
  await expect(services.getByRole("heading", { level: 3 })).toHaveText([
    "Software modernization",
    "Product and MVP engineering",
    "Backend APIs and integrations",
    "Embedded B2B engineering partnerships",
  ])
  const modernization = services.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Software modernization" }),
  })
  await expect(modernization.getByText("Commercial experience")).toBeVisible()
  await expect(
    modernization.getByRole("link", { name: "Kiwibot" })
  ).toHaveAttribute("href", "/#role-kiwibot-senior-frontend-engineer")
  const product = services.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Product and MVP engineering" }),
  })
  await expect(product.getByText("Independent project")).toBeVisible()
  const spendrift = product.getByRole("link", { name: "Spendrift" })
  const href = await spendrift.getAttribute("href")
  expect(href).toMatch(/^\/#project-/)
  await spendrift.click()
  await expect(page.locator(href!.slice(1))).toBeInViewport()
})

test("mobile navigation and project contact are usable with the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const toggle = page.getByRole("button", { name: "Open menu" })
  await toggle.focus()
  await page.keyboard.press("Enter")
  const servicesLink = page
    .locator("#mobile-menu")
    .getByRole("link", { name: "Work with me" })
  await servicesLink.focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(servicesPath)
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  const contactLink = page.getByRole("link", {
    name: "Discuss your project",
  })
  await contactLink.focus()
  await page.keyboard.press("Enter")
  const contact = page.getByRole("region", {
    name: "Tell me about your project",
  })
  await expect(contact).toBeFocused()
  await expect(page).toHaveURL(`${servicesPath}#inquiry`)
  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth
  )
  expect(scrollWidth).toBeLessThanOrEqual(320)
  await page.keyboard.press("Tab")
  const email = contact.getByRole("link", {
    name: siteConfig.contact.email.replace("mailto:", ""),
    exact: true,
  })
  await expect(email).toBeFocused()
  await expect(email).toHaveAttribute(
    "href",
    `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
  )
  expect((await email.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test.describe("direct project email without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("shows a copyable address and a mailto link with a project subject", async ({
    page,
  }) => {
    await page.goto(servicesPath)
    await page.getByRole("link", { name: "Discuss your project" }).click()
    const contact = page.getByRole("region", {
      name: "Tell me about your project",
    })
    const address = siteConfig.contact.email.replace("mailto:", "")
    await expect(
      contact.getByRole("link", { name: address, exact: true })
    ).toHaveAttribute(
      "href",
      `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
    )
    await expect(
      contact.getByText("What to include in your email")
    ).toBeVisible()
    await expect(page.locator("form")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Send inquiry" })
    ).toHaveCount(0)
  })
})

test("project contact uses email alone and remains responsive", async ({
  page,
}) => {
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))
  await page.goto(servicesPath)
  await page.getByRole("link", { name: "Discuss your project" }).click()
  const contact = page.getByRole("region", {
    name: "Tell me about your project",
  })
  await expect(
    contact.getByRole("link", {
      name: siteConfig.contact.email.replace("mailto:", ""),
      exact: true,
    })
  ).toHaveAttribute(
    "href",
    `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
  )
  await expect(page.locator("form, input, textarea")).toHaveCount(0)
  await expect(page.getByText("Your inquiry is saved")).toHaveCount(0)
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width)
    await expect(contact.getByRole("link")).toBeVisible()
    await contact.screenshot({
      path: test.info().outputPath(`project-contact-${width}.png`),
    })
  }
  expect(
    requests.some(
      (url) =>
        url.includes("/api/inquiries") ||
        url.includes("challenges.cloudflare.com")
    )
  ).toBe(false)
  await page.getByRole("link", { name: "Privacy" }).click()
  await expect(page).toHaveURL("/privacy")
  await expect(
    page.getByRole("heading", { name: "Contact by email" })
  ).toBeVisible()
  await expect(
    page.getByText(/Resend|Turnstile|notification was sent/i)
  ).toHaveCount(0)
})

test("retired form and dashboard endpoints are absent", async ({ request }) => {
  for (const path of [
    "/api/inquiries",
    "/api/inquiries?widget",
    "/admin/inquiries",
  ]) {
    expect((await request.get(path)).status()).toBe(404)
    expect(
      (
        await request.post(path, { data: { name: "Synthetic record" } })
      ).status()
    ).toBe(404)
  }
})
