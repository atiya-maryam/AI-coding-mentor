import { expect, test, type Page } from "@playwright/test";
import type { ChatRequest } from "../../lib/types";
import { exercises } from "../../lib/exercises";

async function asGuest(page: Page) {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: "http://127.0.0.1:3217" }]);
}
async function replaceCode(page: Page, text: string) {
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}
const sse = (...events: object[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");

test("protected pages redirect to login, and guest mode opens an empty dashboard", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("streak")).toHaveText("0");
  await expect(page.getByTestId("solved")).toHaveText(`0/${exercises.length}`);
  await expect(page.getByTestId("week-total")).toHaveText("0");
  await expect(page.getByText("No activity in the last 7 days")).toBeVisible();
  await expect(page.getByText("Solved exercises will be listed here.")).toBeVisible();
  await expect(page.getByText(/No weak topics yet/)).toBeVisible();
  await expect(page.getByText("Guest mode keeps progress in this browser.")).toBeVisible();
});

test("lab runs feed the dashboard: streak, weekly activity, weak topics and recently solved", async ({ page }) => {
  await asGuest(page);
  await page.goto("/?lab=sum");
  await expect(page.getByText("Add the positive values")).toBeVisible();
  await page.getByText("Run tests").click();
  await expect(page.getByText(/passed$/)).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByTestId("streak")).toHaveText("1");
  await expect(page.getByTestId("week-total")).toHaveText("1");
  await expect(page.locator(".weak strong")).toHaveText(["Loops"]);
  await expect(page.getByText(/Last issue: sumPositive\(\[2,-1,3\]\) returned 4, expected 5/)).toBeVisible();
  await expect(page.getByRole("img", { name: "Activity in the last 7 days" })).toBeVisible();

  await page.getByRole("link", { name: "Practice loops" }).click();
  await replaceCode(page, exercises[1].solution);
  await page.getByText("Run tests").click();
  await expect(page.getByText("All tests passed!")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByTestId("solved")).toHaveText(`1/${exercises.length}`);
  await expect(page.getByTestId("week-total")).toHaveText("2");
  await expect(page.locator(".recent")).toContainText("Add the positive values");
  await expect(page.getByText(/No weak topics yet/)).toBeVisible();
  await expect(page.getByText("1 of 3 practice exercises", { exact: false })).toBeVisible();
});

test("settings save a display name and the theme persists across reloads", async ({ page }) => {
  await asGuest(page);
  await page.goto("/settings");
  await page.getByLabel("Display name").fill("Sara");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sara");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("mentor streams a reply, regenerates the last answer and records chat activity", async ({ page }) => {
  await asGuest(page);
  const requests: ChatRequest[] = [];
  const accepts: string[] = [];
  await page.route("**/api/chat", async (route) => {
    requests.push(route.request().postDataJSON());
    accepts.push(route.request().headers()["accept"] ?? "");
    const n = requests.length;
    await route.fulfill({
      headers: { "Content-Type": "text/event-stream" },
      body: sse({ delta: `Reply ${n}: ` }, { delta: "check the loop." }, { done: true }),
    });
  });
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  await page.getByLabel("Question", { exact: true }).fill("Why does my loop stop?");
  await page.getByText("Send", { exact: true }).click();
  await expect(page.getByText("Reply 1: check the loop.")).toBeVisible();
  expect(accepts[0]).toContain("text/event-stream");

  await page.getByRole("button", { name: "Regenerate last reply" }).click();
  await expect(page.getByText("Reply 2: check the loop.")).toBeVisible();
  await expect(page.getByText("Reply 1: check the loop.")).toHaveCount(0);
  await expect(page.getByText("Why does my loop stop?")).toHaveCount(1);
  expect(requests[1].messages).toHaveLength(1);
  expect(requests[1].messages[0].content).toBe("Why does my loop stop?");

  await page.reload();
  await expect(page.getByText("Reply 2: check the loop.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByTestId("week-total")).toHaveText("1");
  await expect(page.locator(".lang-list")).toContainText("Python");
});

test("stop cancels a pending reply and restores the draft", async ({ page }) => {
  let release = () => {};
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await route.abort().catch(() => {});
  });
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  const field = page.getByLabel("Question", { exact: true });
  await field.fill("Explain recursion");
  await field.press("Enter");
  await expect(page.getByText("Thinking…")).toBeVisible();
  await page.getByRole("button", { name: "Stop response" }).click();
  await expect(page.getByText("Thinking…")).toBeHidden();
  await expect(field).toHaveValue("Explain recursion");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  release();
});

test("mobile dashboard uses a drawer and fits the screen", async ({ page }) => {
  await asGuest(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard");
  await expect(page.getByTestId("streak")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole("link", { name: "Settings" })).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Profile and preferences" })).toBeVisible();
});

test("auth pages render recovery and sign-up flows", async ({ page }) => {
  await page.goto("/login?next=//evil.test");
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup?next=%2Fdashboard");
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/login\?error=/);
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
});
