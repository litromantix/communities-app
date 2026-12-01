import {test, expect} from "@playwright/test";

test("navigation responds while destination data is still loading", async ({page}) => {
  await page.goto("/privacy");
  const explore = page.getByRole("navigation", {name: "Main navigation"}).getByRole("link", {name: "Explore", exact: true});
  await expect(explore).toBeVisible();
  // Give production Link prefetch time to warm the route's loading boundary.
  await explore.hover();
  await page.waitForTimeout(1000);
  let release!: () => void;
  const gate = new Promise<void>(resolve => {release = resolve;});
  let held = false;
  await page.route("**/communities?*", async route => {
    if (route.request().headers()["rsc"] === "1" && !route.request().headers()["next-router-prefetch"]) {
      held = true;
      await gate;
    }
    await route.continue();
  });
  try {
    await explore.click();
    await expect.poll(() => held).toBe(true);
    await expect(page.getByRole("status").filter({hasText: "Loading page..."})).toBeVisible();
    await expect(page.getByRole("navigation", {name: "Main navigation"})).toBeVisible();
  } finally {
    release();
  }
  // The signed-out test visitor still follows the protected route's login
  // redirect once the delayed response arrives.
  await expect(page.getByRole("heading", {name: "Welcome back"})).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/communities");
});
