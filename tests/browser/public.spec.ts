import { expect, test } from "@playwright/test";

for (const path of ["/", "/login", "/signup", "/forgot-password", "/resend-verification", "/reset-password", "/rules", "/privacy", "/support", "/install"]) {
  test(`${path} has a usable public layout`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("We couldn't load");
    await expect(page.getByRole("link", { name: "Bilkent Comms home" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("keyboard users can skip navigation", async ({ page }) => {
  await page.goto("/login");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

for (const theme of ["light", "dark"]) {
  test(`search has one focus frame in ${theme} mode`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem("bilkent-comms-theme", value), theme);
    await page.goto("/");
    const input = page.getByRole("searchbox", { name: "Search communities" });
    const submit = page.getByRole("button", { name: "Search", exact: true });
    const field = page.locator("[data-search-field]");
    const restingShadow = await field.evaluate(element => getComputedStyle(element).boxShadow);
    await input.click();
    await page.keyboard.press("Tab");
    await expect(submit).toBeFocused();
    // The submit button keeps the ordinary keyboard outline.
    await expect(submit).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Shift+Tab");
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("outline-style", "none");
    expect(await field.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe(restingShadow);
  });
}

test("signed-out members are sent to login with a return destination", async ({ page }) => {
  await page.goto("/communities");
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("notifications require sign-in and keep their return destination",async({page})=>{
  await page.goto("/notifications");
  await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/notifications");
});

for (const path of ["/courses", "/courses/new", "/courses/10000000-0000-4000-8000-000000000001"]) {
  test(`${path} requires sign-in and preserves its destination`, async ({page}) => {
    await page.goto(path);
    await expect(page.getByRole("heading", {name:"Welcome back"})).toBeVisible();
    expect(new URL(page.url()).searchParams.get("next")).toBe(path);
  });
}

test("a shared event keeps its destination when sign-in is required", async ({ page }) => {
  const path = "/communities/20000000-0000-4000-8000-000000000002?event=10000000-0000-4000-8000-000000000001";
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe(path);
  await expect(page.locator('input[name="next"]')).toHaveValue(path);
});

test("missing pages offer a way home", async ({ page }) => {
  await page.goto("/auth/page-that-does-not-exist");
  await expect(page.getByRole("heading", { name: "We couldn't find this page" })).toBeVisible();
  await page.getByRole("link", { name: "Go home", exact: true }).click();
  await expect(page).toHaveURL("/");
});

test("small phones keep navigation and account fields within the viewport", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const path of ["/", "/signup", "/rules", "/privacy", "/support"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`${path === "/" ? "home" : path.slice(1)}-320.png`), fullPage: true });
  }
});

test("footer keeps support and install links without policy links", async ({ page }) => {
  await page.goto("/login");
  for (const [name, path] of [["Install app", "/install"], ["Support & contact", "/support"]]) {
    await page.getByRole("navigation", { name: "Footer", exact: true }).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(page.locator("h1")).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Community rules", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Reset your password", exact: true })).toHaveAttribute("href", "/forgot-password");
  const reportLink = page.getByRole("link", { name: "Report a safety concern by email" });
  await expect(reportLink).toHaveAttribute("href", /^mailto:[^?]+\?subject=Bilkent%20Comms%3A%20private%20safety%20report$/);
});

test("invalid email stays in the form without sending a request", async ({ page }) => {
  await page.goto("/forgot-password");
  let submissions = 0;
  page.on("request", request => { if (request.method() === "POST") submissions++; });
  const email = page.getByLabel("Bilkent email");
  await email.fill("invalid-address");
  await page.locator("form button[type=submit]").click();
  expect(await email.evaluate((element: HTMLInputElement) => element.validity.typeMismatch)).toBe(true);
  expect(submissions).toBe(0);
});
