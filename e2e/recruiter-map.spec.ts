import { expect, test } from "@playwright/test"

import { siteConfig } from "../content/site"

test("recruiter view separates work and projects and offers a PDF download", async ({
  page,
}) => {
  await page.goto("/")
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Recruiter view" })
    .click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    siteConfig.name
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${siteConfig.siteUrl}/recruiter`
  )
  await expect(
    page
      .getByRole("region", { name: "Selected commercial experience" })
      .getByRole("heading", { name: "Kiwibot" })
  ).toBeVisible()
  await expect(
    page
      .getByRole("region", { name: "Selected independent projects" })
      .getByRole("link", { name: "Spendrift" })
  ).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download résumé (PDF)" }).click(),
  ])
  expect(download.suggestedFilename()).toBe(
    siteConfig.resumePath.split("/").at(-1)
  )
  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("navigation")).toBeHidden()
  await expect(
    page.getByRole("heading", { name: "Selected commercial experience" })
  ).toBeVisible()
})

test("engineering map filters and opens evidence using the keyboard", async ({
  page,
}) => {
  await page.goto("/")
  const map = page.getByRole("region", { name: "Engineering map" })
  const all = map.getByRole("radio", { name: "All", exact: true })
  await all.focus()
  await page.keyboard.press("ArrowRight")
  await expect(map.getByRole("radio", { name: "Commercial" })).toBeChecked()
  await expect(map.getByText("Applied AI", { exact: true })).toHaveCount(0)
  const backend = map.getByText("Backend and Data Engineering", { exact: true })
  await backend.focus()
  await page.keyboard.press("Enter")
  const evidence = map.getByRole("link", { name: "Kiwibot" })
  await expect(evidence).toBeVisible()
  await evidence.click()
  await expect(
    page.locator("#role-kiwibot-senior-frontend-engineer")
  ).toBeInViewport()
})

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false })

  test("evidence opens using the native disclosure and links to rendered experience", async ({
    page,
  }) => {
    await page.goto("/")
    const map = page.getByRole("region", { name: "Engineering map" })
    await map.getByText("Backend and Data Engineering", { exact: true }).click()
    await map.getByRole("link", { name: "Kiwibot", exact: true }).click()
    await expect(
      page.locator("#role-kiwibot-senior-frontend-engineer")
    ).toBeInViewport()
  })
})
