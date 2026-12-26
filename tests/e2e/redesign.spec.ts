import { expect, test, type Page } from "@playwright/test";
import { exercises } from "../../lib/exercises";

async function asGuest(page: Page) {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: "http://127.0.0.1:3217" }]);
}
async function replaceCode(page: Page, text: string) {
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}
const nova = (page: Page) => page.locator(".mascot").first();

test("landing challenge runs real tests and Pip reacts to the result", async ({ page }) => {
  await page.goto("/");
  await expect(nova(page)).toBeVisible();
  const code = page.getByLabel("Challenge code");
  await page.getByRole("button", { name: "Run code" }).click();
  await expect(page.getByText("0 of 4 cases pass", { exact: false })).toBeVisible();
  await expect(nova(page)).toHaveAttribute("data-mood", "curious");
  await code.fill(exercises[0].solution);
  await expect(nova(page)).toHaveAttribute("data-mood", "typing");
  await code.press("ControlOrMeta+Enter");
  await expect(page.getByText("All 4 cases pass. Nice fix!")).toBeVisible();
  await expect(nova(page)).toHaveAttribute("data-mood", "celebrate");
  await page.getByRole("button", { name: "More challenges" }).click();
  await expect(page.getByText("Run tests")).toBeVisible();
});
test("Nova reacts to failing and passing lab runs, and the console logs each case", async ({ page }) => {
  await page.goto("/?lab=even");
  await page.getByText("Run tests").click();
  await expect(page.getByText("0 / 4 passed")).toBeVisible();
  await expect(nova(page)).toHaveAttribute("data-mood", "curious");
  await page.getByRole("tab", { name: /Console/ }).click();
  await expect(page.locator(".log .bad")).toHaveCount(4);
  await replaceCode(page, exercises[0].solution);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByText("All tests passed!")).toBeVisible();
  await expect(nova(page)).toHaveAttribute("data-mood", "celebrate");
  await expect(page.getByRole("tab", { name: /Tests/ })).toHaveAttribute("aria-selected", "true");
});

test("a runtime error highlights the failing line", async ({ page }) => {
  await page.goto("/?lab=even");
  await replaceCode(page, "function isEven(n) {\n  return n.missing.value;\n}");
  await page.getByText("Run tests").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Line 2");
  await expect(page.locator(".cm-error-line")).toHaveCount(1);
  await expect(page.locator(".cm-error-line")).toContainText("n.missing.value");
});

test("the lab splitter resizes with the keyboard and remembers its width", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?lab=even");
  const splitter = page.getByRole("separator", { name: "Resize panels" });
  await expect(splitter).toHaveAttribute("aria-valuenow", "38");
  await splitter.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(splitter).toHaveAttribute("aria-valuenow", "44");
  await page.reload();
  await expect(page.getByRole("separator", { name: "Resize panels" })).toHaveAttribute("aria-valuenow", "44");
});

test("chat shows Nova thinking, highlighted code and an animated copy confirmation", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  let release = () => {};
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await route.fulfill({ json: { reply: "Try this:\n\n```javascript\nconst total = 1 + 2;\n```" } });
  });
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  await page.getByLabel("Question", { exact: true }).fill("Show me addition");
  await page.getByText("Send", { exact: true }).click();
  await expect(page.locator(".chat-head .mascot")).toHaveAttribute("data-mood", "thinking");
  await expect(page.getByText("Thinking…")).toBeVisible();
  release();
  const block = page.locator(".block-code").last();
  await expect(block.locator(".hljs-keyword")).toHaveText("const");
  await block.getByRole("button", { name: "Copy" }).click();
  await expect(block.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("const total = 1 + 2;");
  await expect(page.getByRole("complementary", { name: "Conversation history" })).toContainText("Python");
});

test("dashboard shows rings, heatmap and achievements from real activity", async ({ page }) => {
  await asGuest(page);
  await page.goto("/dashboard");
  await expect(page.getByTestId("badges")).toHaveText("0/6");
  await expect(page.getByText("No runs yet")).toBeVisible();
  await expect(page.locator(".badge[data-earned='true']")).toHaveCount(0);
  await expect(page.locator(".heat span[data-level]:not([data-level='0'])")).toHaveCount(0);

  await page.goto("/?lab=even");
  await page.getByText("Run tests").click();
  await expect(page.getByText("0 / 4 passed")).toBeVisible();
  await replaceCode(page, exercises[0].solution);
  await page.getByText("Run tests").click();
  await expect(page.getByText("All tests passed!")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByTestId("badges")).toHaveText("3/6");
  await expect(page.locator(".badge[data-earned='true'] b")).toHaveText(["First run", "First solve", "Comeback"]);
  await expect(page.locator(".prog-ring").nth(1)).toContainText("50%");
  const heat = page.getByRole("group", { name: /Activity heatmap/ });
  await heat.focus();
  await expect(page.locator(".heat-foot")).toContainText(": 2 activities");
  await expect(page.locator(".heat span[data-level='2']")).toHaveCount(1);
});

test("the sidebar collapses, keeps accessible names and remembers the choice", async ({ page }) => {
  await asGuest(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.locator(".shell")).toHaveAttribute("data-collapsed", "true");
  await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
  await page.reload();
  await expect(page.locator(".shell")).toHaveAttribute("data-collapsed", "true");
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(page.locator(".shell")).toHaveAttribute("data-collapsed", "false");
});

test("auth pages use a split layout with Nova on desktop and stack on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/login");
  await expect(page.locator(".auth-art .mascot")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".auth-art")).toBeHidden();
  await expect(page.getByRole("button", { name: "Continue as guest" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("reduced motion still renders the challenge and mascot", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3217/");
  await expect(page.getByLabel("Challenge code")).toBeVisible();
  await expect(page.locator(".mascot").first()).toBeVisible();
  await context.close();
});

test("without accounts configured, auth pages show a clean guest path", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByText("Start learning right away")).toBeVisible();
  await expect(page.getByText(/not set up|not configured/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Guest mode keeps progress in this browser.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveCount(0);
});

test("the public landing page links into the mentor, and old workspace links redirect", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("hints first");
  await expect(page.getByRole("link", { name: "Start learning", exact: true })).toHaveAttribute("href", "/mentor");
  await page.getByRole("link", { name: "Start learning free" }).click();
  await expect(page).toHaveURL(/\/mentor$/);
  await expect(page.getByText("Set up your session")).toBeVisible();
  await page.getByRole("button", { name: "Java", exact: true }).click();
  await expect(page.getByLabel("Programming language")).toHaveValue("Java");
  await page.goto("/?lab=sum");
  await expect(page).toHaveURL(/\/mentor\?lab=sum$/);
  await expect(page.getByText("Add the positive values")).toBeVisible();
});