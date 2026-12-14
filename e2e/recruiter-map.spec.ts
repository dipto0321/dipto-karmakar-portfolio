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

test("engineering map keeps AI and tooling evidence distinct without duplicates", async ({
  page,
}) => {
  await page.goto("/")
  const map = page.getByRole("region", { name: "Engineering map" })
  await expect(map.locator("ul > li > details > summary")).toHaveCount(4)

  const summaries = map.locator("ul > li > details > summary")
  for (let index = 0; index < (await summaries.count()); index++) {
    await summaries.nth(index).click()
  }

  const projectLinks = map.locator('a[href^="#project-"]')
  const projectTitles = await projectLinks.allTextContents()
  expect(new Set(projectTitles).size).toBe(projectTitles.length)
  expect(projectTitles).toEqual(
    expect.arrayContaining(["SkillVector", "Spendrift", "backendctl", "nodeup"])
  )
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
