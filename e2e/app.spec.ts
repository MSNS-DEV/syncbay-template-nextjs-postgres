import { expect, test, type Page } from "@playwright/test";

const SHOTS = "docs/screenshots";

function uniqueEmail(tag: string) {
  return `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** Fails the test on CSP violations or uncaught page errors. */
function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Content Security Policy|Refused to/i.test(msg.text())) problems.push(msg.text());
  });
  page.on("pageerror", (err) => problems.push(err.message));
  return problems;
}

async function signUp(page: Page, name: string, email: string, password = "correct-horse-battery") {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/projects$/);
}

async function createProject(page: Page, name: string) {
  await page.getByPlaceholder("New project name").fill(name);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/\/projects\/[a-z0-9]+$/);
  await expect(page.getByTestId("project-title")).toHaveText(name);
}

async function setTheme(page: Page, theme: "light" | "dark") {
  await page.evaluate((t) => localStorage.setItem("theme", t), theme);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test("health endpoint reports the database", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(await res.json()).toEqual({ status: "ok", checks: { db: "ok" } });
});

test("pages send security headers", async ({ request }) => {
  const res = await request.get("/");
  const headers = res.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("sign up, create a project, add a task, move it to done, filter, delete", async ({ page }) => {
  const problems = watchConsole(page);
  await signUp(page, "Ada Lovelace", uniqueEmail("flow"));
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();

  await createProject(page, "Launch plan");

  // Add a task.
  await page.getByLabel("Title").fill("Write the release notes");
  await page.getByLabel("Description (optional)").fill("Cover the new filters.");
  await page.getByLabel("Due date (optional)").fill("2030-01-15");
  await page.getByRole("button", { name: "Add task" }).click();
  const task = page.getByTestId("task").filter({ hasText: "Write the release notes" });
  await expect(task).toBeVisible();
  await expect(task.getByTestId("task-status")).toHaveText("To do");
  await expect(task).toContainText("Jan 15, 2030");
  await expect(page.getByTestId("count-todo")).toHaveText("1");

  // A second task stays in "to do".
  await page.getByLabel("Title").fill("Book the venue");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByTestId("task")).toHaveCount(2);

  // Move to done (optimistic, then confirmed by the server).
  await task.getByRole("button", { name: "Move to doing" }).click();
  await expect(task.getByTestId("task-status")).toHaveText("Doing");
  await task.getByRole("button", { name: "Move to done" }).click();
  await expect(task.getByTestId("task-status")).toHaveText("Done");
  await expect(page.getByTestId("count-done")).toHaveText("1");

  // Filter by status.
  await page.getByRole("link", { name: /^Done/ }).click();
  await expect(page).toHaveURL(/status=done/);
  await expect(page.getByTestId("task")).toHaveCount(1);
  await expect(page.getByTestId("task")).toContainText("Write the release notes");
  await page.getByRole("link", { name: /^To do/ }).click();
  await expect(page).toHaveURL(/status=todo/);
  await expect(page.getByTestId("task")).toHaveCount(1);
  await expect(page.getByTestId("task")).toContainText("Book the venue");

  // Persisted: reload keeps the state.
  await page.getByRole("link", { name: /^All/ }).click();
  await expect(page).not.toHaveURL(/status=/);
  await page.reload();
  await expect(page.getByTestId("task")).toHaveCount(2);

  // Edit a task.
  const venue = page.getByTestId("task").filter({ hasText: "Book the venue" });
  await venue.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("form", { name: "Edit Book the venue" }).getByLabel("Title").fill("Book the big venue");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("task").filter({ hasText: "Book the big venue" })).toBeVisible();

  // Delete tasks.
  await page.getByRole("button", { name: "Delete Write the release notes" }).click();
  await expect(page.getByTestId("task")).toHaveCount(1);
  await page.getByRole("button", { name: "Delete Book the big venue" }).click();
  await expect(page.getByTestId("empty-tasks")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("empty-tasks")).toBeVisible();

  // Rename, then delete the project.
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Project name").fill("Launch plan v2");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("project-title")).toHaveText("Launch plan v2");
  await page.getByRole("button", { name: "Delete project" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText("Launch plan v2")).toHaveCount(0);

  // Sign out.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sign in" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("invalid sign-up shows field errors", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Bob");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/sign-up$/);
});

test("wrong password is rejected", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("demo@syncbay.app");
  await page.getByLabel("Password").fill("definitely-wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Invalid email or password.")).toBeVisible();
});

test("another user cannot open someone else's project", async ({ browser }) => {
  const owner = await browser.newContext();
  const ownerPage = await owner.newPage();
  await signUp(ownerPage, "Owner", uniqueEmail("owner"));
  await createProject(ownerPage, "Private roadmap");
  const projectUrl = ownerPage.url();
  await owner.close();

  const intruder = await browser.newContext();
  const page = await intruder.newPage();
  await signUp(page, "Intruder", uniqueEmail("intruder"));
  const res = await page.goto(projectUrl);
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("Private roadmap")).toHaveCount(0);
  await page.goto("/projects");
  await expect(page.getByText("Private roadmap")).toHaveCount(0);
  await intruder.close();
});

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("dark mode toggle switches and remembers the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.reload();
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);
  const toggle = page.getByRole("button", { name: "Switch to dark mode" });
  await toggle.click();
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toHaveAttribute("aria-pressed", "true");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe("rgb(250, 250, 250)");
  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).not.toHaveClass(/dark/);
});

test("dark mode follows prefers-color-scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("screenshots", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await setTheme(page, "light");
  await page.screenshot({ path: `${SHOTS}/home-light.png` });
  await setTheme(page, "dark");
  await page.screenshot({ path: `${SHOTS}/home-dark.png` });
  await setTheme(page, "light");

  // Board screens with the seeded demo account (SEED_DEMO_DATA=true).
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("demo@syncbay.app");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText("Website relaunch")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/projects.png` });
  await page.getByRole("link", { name: /Website relaunch/ }).click();
  await expect(page.getByTestId("task").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/board.png` });
  await setTheme(page, "dark");
  await page.screenshot({ path: `${SHOTS}/board-dark.png` });
  await setTheme(page, "light");
});
