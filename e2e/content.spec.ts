import { test, expect } from "@playwright/test"

test.describe("cms content", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/")
  })

  test("no section shows the CMS error fallback", async ({ page }) => {
    // toHaveCount(0) avoids strict-mode violation when multiple sections are checked
    await expect(page.getByText("Unable to load content")).toHaveCount(0)
  })

  test("hero renders the current professional identity", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Dipto Karmakar" })
    ).toBeVisible()
    await expect(
      page
        .getByRole("region", { name: /introduction/i })
        .getByText("Senior Software Engineer", { exact: true })
    ).toBeVisible()
  })

  test("projects section has at least one project card from CMS", async ({
    page,
  }) => {
    const workSection = page.getByRole("region", { name: /selected work/i })
    // Each project has an h3 title
    await expect(
      workSection.getByRole("heading", { level: 3 }).first()
    ).toBeVisible()
  })

  test("experience timeline has at least one role from CMS", async ({
    page,
  }) => {
    const aboutSection = page.getByRole("region", {
      name: /about and experience/i,
    })
    // Each role entry has an h3 heading
    await expect(
      aboutSection.getByRole("heading", { level: 3 }).first()
    ).toBeVisible()
  })

  test("older career details stay available in compact disclosures", async ({
    page,
  }) => {
    const role = page.locator("#role-unipolar-software-developer")
    await expect(role).toBeVisible()
    const details = role.locator("xpath=ancestor::li[1]").locator("details")
    await expect(details).toHaveCount(1)
    await expect(details).not.toHaveAttribute("open", "")
    await details.getByText("Role details and technologies").click()
    await expect(details).toContainText("C#/WPF")
  })

  test("footer shows current year and name", async ({ page }) => {
    const footer = page.getByRole("contentinfo")
    await expect(footer).toContainText(String(new Date().getFullYear()))
    await expect(footer).toContainText("Dipto Karmakar")
  })
})
