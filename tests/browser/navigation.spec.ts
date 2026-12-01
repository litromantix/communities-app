import {test, expect} from "@playwright/test";

test("navigation responds while destination data is still loading", async ({page}) => {
  const prefetched = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/"
    && response.request().headers()["next-router-prefetch"] === "1"
    && !response.request().headers()["next-router-segment-prefetch"],
  );
  await page.goto("/privacy");
  await expect(page.getByRole("navigation", {name: "Main navigation"})).toBeVisible();
  const home = page.getByRole("link", {name: "Bilkent Comms home"});
  // Wait for the actual preload, rather than assuming live network traffic
  // completes in one second. Then hold only the click's destination request.
  await home.hover();
  await (await prefetched).finished();
  let release!: () => void;
  const gate = new Promise<void>(resolve => {release = resolve;});
  let held = false;
  await page.route("**/?*", async route => {
    if (route.request().headers()["rsc"] === "1" && !route.request().headers()["next-router-prefetch"]) {
      held = true;
      await gate;
    }
    await route.continue();
  });
  try {
    await home.click();
    await expect.poll(() => held).toBe(true);
    await expect(page.getByRole("status").filter({hasText: "Loading page..."})).toBeVisible();
    await expect(page.getByRole("navigation", {name: "Main navigation"})).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByRole("heading", {name: /Find your people/})).toBeVisible();
  await expect(page).toHaveURL("/");
});
