import { test, expect } from "@playwright/test"

const path = "/admin/inquiries"
const id = "11111111-1111-4111-8111-000000000000"
const ownerEmail = "owner@example.test"
const password = "synthetic-password"

test("inbox denies access without an isolated configuration or session", async ({
  request,
}) => {
  const response = await request.get(path + "?id=" + id)
  expect(response.status()).toBe(
    process.env.INQUIRY_ADMIN_LOCAL_URL ? 401 : 404
  )
  expect(response.headers()["cache-control"]).toContain("no-store")
  expect(response.headers()["x-robots-tag"]).toContain("noindex")
  expect(await response.text()).not.toContain("synthetic@example.test")
})

test.describe("isolated synthetic owner inbox", () => {
  test.skip(!process.env.INQUIRY_ADMIN_LOCAL_URL, "Requires local Auth fixture")
  test("rejects unrelated authenticated accounts, expired tokens and cross-origin forms", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    await page.goto(path)
    await page.getByLabel("Email").fill("other@example.test")
    await page.getByLabel("Password").fill(password)
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByRole("alert")).toHaveText("Sign-in failed.")
    await context.addCookies([
      {
        name: "inquiry_owner",
        value: "expired-token",
        url: baseURL!,
        httpOnly: true,
        secure: true,
      },
    ])
    expect((await page.goto(path + "?id=" + id))?.status()).toBe(401)
    const response = await request.post(path, {
      form: { action: "filter" },
      headers: { origin: "https://example.test" },
    })
    expect(response.status()).toBe(403)
  })

  test("owner can browse, filter, inspect and sign out with no shared cache", async ({
    page,
    context,
    baseURL,
  }) => {
    await page.goto(path)
    await page.getByLabel("Email").fill(ownerEmail)
    await page.getByLabel("Password").fill(password)
    await page.getByRole("button", { name: "Sign in" }).press("Enter")
    await expect(
      page.getByRole("heading", { name: "Recent inquiries" })
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Synthetic <script>client</script>" })
    ).toBeVisible()
    await page.screenshot({
      path: test.info().outputPath("synthetic-owner-inbox-desktop.png"),
    })
    const cookie = (await context.cookies()).find(
      (cookie) => cookie.name === "inquiry_owner"
    )!
    expect(
      cookie.httpOnly && cookie.secure && cookie.sameSite === "Strict"
    ).toBeTruthy()
    await page.getByRole("button", { name: "Next" }).click()
    await expect(page.getByText("Page 2")).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Synthetic client 22" })
    ).toBeVisible()
    await page.getByLabel("Search name or company").fill("no match")
    await page.getByRole("button", { name: "Filter", exact: true }).click()
    await expect(
      page.getByText("No inquiries match these filters.")
    ).toBeVisible()
    expect(page.url()).not.toContain("no%20match")
    await page.getByLabel("Search name or company").fill("fixture-error")
    await page.getByRole("button", { name: "Filter", exact: true }).click()
    await expect(
      page.getByRole("heading", { name: "Inbox unavailable" })
    ).toBeVisible()
    await page.goto(path)
    await page.getByLabel("Service").selectOption("modernization")
    await page.getByRole("button", { name: "Filter", exact: true }).click()
    await expect(
      page.getByRole("link", { name: "Synthetic client 1", exact: true })
    ).toHaveCount(0)
    await page
      .getByRole("link", { name: "Synthetic <script>client</script>" })
      .click()
    await expect(
      page.getByRole("link", { name: "Reply by email" })
    ).toHaveAttribute("href", "mailto:synthetic@example.test")
    await expect(page.getByText("inquiry-privacy-v1")).toBeVisible()
    await expect(
      page.getByText("<img src=x onerror=alert(1)>", { exact: false })
    ).toBeVisible()
    expect(await page.locator("script, img").count()).toBe(0)
    const response = await page.reload()
    expect(response?.headers()["cache-control"]).toContain("no-store")
    expect(response?.headers()["content-security-policy"]).toContain(
      "default-src 'none'"
    )
    await page.setViewportSize({ width: 320, height: 720 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(320)
    await page.screenshot({
      path: test.info().outputPath("synthetic-owner-detail.png"),
      fullPage: true,
    })
    await page.getByRole("link", { name: "Back to inquiries" }).click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(320)
    await page.screenshot({
      path: test.info().outputPath("synthetic-owner-inbox.png"),
      fullPage: true,
    })
    await page.getByRole("button", { name: "Sign out" }).click()
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
    await context.addCookies([
      {
        name: cookie.name,
        value: cookie.value,
        url: baseURL!,
        httpOnly: true,
        secure: true,
      },
    ])
    expect((await page.goto(path + "?id=" + id))?.status()).toBe(401)
  })
})
