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

test("mobile navigation and inquiry are usable with the keyboard", async ({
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
  const inquiryLink = page.getByRole("link", {
    name: "Start a project inquiry",
  })
  await inquiryLink.focus()
  await page.keyboard.press("Enter")
  const inquiry = page.getByRole("region", {
    name: "Tell me about your project",
  })
  await expect(inquiry).toBeFocused()
  await expect(page).toHaveURL(`${servicesPath}#inquiry`)
  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth
  )
  expect(scrollWidth).toBeLessThanOrEqual(320)
})

test.describe("email inquiry without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("shows a copyable address and a mailto link with a project subject", async ({
    page,
  }) => {
    await page.goto(servicesPath)
    await page.getByRole("link", { name: "Start a project inquiry" }).click()
    const inquiry = page.getByRole("region", {
      name: "Tell me about your project",
    })
    const address = siteConfig.contact.email.replace("mailto:", "")
    await expect(
      inquiry.getByRole("link", { name: address, exact: true })
    ).toHaveAttribute(
      "href",
      `${siteConfig.contact.email}?subject=Engineering%20project%20inquiry`
    )
    await expect(
      inquiry.getByText("What to include in your email")
    ).toBeVisible()
  })
})
