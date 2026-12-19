import { expect, test } from "@playwright/test";

// sbc.me/writing mirrors Substack at build time, so these read live Substack
// data and only check the shape of the pages, not specific posts.
test.describe("writing", () => {
  test("lists Substack posts and links each to its own page", async ({ page }) => {
    await page.goto("/writing");
    await expect(page.getByRole("heading", { name: "Writing" })).toBeVisible();
    const links = page.getByTestId("writing-list").getByRole("link");
    await expect(links.first()).toBeVisible();

    const title = (await links.first().textContent())!.trim();
    await links.first().click();
    await expect(page).toHaveURL(/\/writing\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByTestId("post-body").locator("p").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /like or comment on Substack/ })).toHaveAttribute(
      "href",
      /^https:\/\/samcat\.substack\.com\/p\/.+\/comments$/,
    );
  });

  test("post pages drop Substack's subscribe forms and point search engines at Substack", async ({ page }) => {
    await page.goto("/writing");
    await page.getByTestId("writing-list").getByRole("link").first().click();
    await expect(page.getByTestId("post-body").locator("form, .image-link-expand, source")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https:\/\/samcat\.substack\.com\/p\//);
  });
});
