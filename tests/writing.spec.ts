import { expect, test } from "@playwright/test";

// Check the shape and consistency of writing pages, whether using a live or
// previously verified snapshot.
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

  test("public snapshot, fingerprint, and rendered index agree", async ({ page, request }) => {
    const metaResponse = await request.get("/writing/sync.json");
    const snapshotResponse = await request.get("/writing/snapshot.json");
    expect(metaResponse.ok()).toBe(true);
    expect(snapshotResponse.ok()).toBe(true);
    const meta = await metaResponse.json();
    const snapshot = await snapshotResponse.json();
    expect(snapshot.fingerprint).toBe(meta.fingerprint);
    expect(snapshot.syncedAt).toBe(meta.syncedAt);
    expect(snapshot.posts.length).toBeGreaterThan(0);
    await page.goto("/writing");
    const links = page.getByTestId("writing-list").getByRole("link");
    await expect(links).toHaveCount(snapshot.posts.length);
    for (let i = 0; i < snapshot.posts.length; i++) {
      await expect(links.nth(i)).toHaveAttribute("href", `/writing/${snapshot.posts[i].slug}`);
    }
  });
});
