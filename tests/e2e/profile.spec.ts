import { expect, test, type Page } from "@playwright/test";
import { exercises } from "../../lib/exercises";

const base = "http://127.0.0.1:3217";
async function asGuest(page: Page) {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: base }]);
}
const profileButton = (page: Page) => page.getByRole("button", { name: /^Profile menu for/ });
const sidebarName = (page: Page) => page.locator(".profile-btn .who-text strong");
const sidebarAvatar = (page: Page) => page.locator(".profile-btn .avatar-initials");

test("onboarding asks a guest for their name and uses it everywhere, after reloads too", async ({ page }) => {
  await asGuest(page);
  await page.goto("/mentor");
  await expect(sidebarName(page)).toHaveText("Add your name");
  await expect(page.locator(".profile-btn")).not.toContainText("Guest");
  await page.getByLabel("Your name").fill("  Maryam ");
  await page.getByText("Start mentoring").click();
  await expect(sidebarName(page)).toHaveText("Maryam");
  await expect(sidebarAvatar(page)).toHaveText("M");
  await expect(profileButton(page)).toHaveAccessibleName("Profile menu for Maryam");

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("mentor.settings.v1") ?? "{}"));
  expect(stored.displayName).toBe("Maryam");

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Maryam!");
  await expect(page.getByLabel("What should Pip call you?")).toHaveCount(0);

  // Reopen the browser tab: localStorage keeps the name.
  const again = await page.context().newPage();
  await again.goto("/mentor");
  await expect(again.locator(".profile-btn .who-text strong")).toHaveText("Maryam");
  await expect(again.getByLabel("Your name")).toHaveCount(0);
  await expect(again.getByText("Welcome back, Maryam!", { exact: false })).toBeVisible();
});

test("the dashboard asks for a name when none is set, and after activity says welcome back", async ({ page }) => {
  await asGuest(page);
  await page.goto("/mentor?lab=even");
  await page.getByText("Run tests").click();
  await expect(page.getByText("0 / 4 passed")).toBeVisible();
  await page.goto("/dashboard");
  await page.getByLabel("What should Pip call you?").fill("Aisha");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome back, Aisha!");
  await expect(sidebarAvatar(page)).toHaveText("A");
});

test("editing the name in Settings and in the profile menu updates the sidebar immediately", async ({ page }) => {
  await asGuest(page);
  await page.goto("/settings");
  await page.getByLabel("Display name").fill("Sara Khan");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await expect(sidebarName(page)).toHaveText("Sara Khan");
  await expect(sidebarAvatar(page)).toHaveText("SK");

  await profileButton(page).click();
  const menu = page.getByRole("dialog", { name: "Profile menu" });
  await menu.getByRole("button", { name: "Edit name" }).click();
  await menu.getByLabel("Change your name").fill("Zara");
  await menu.getByRole("button", { name: "Save name" }).click();
  await expect(sidebarName(page)).toHaveText("Zara");
  await expect(sidebarAvatar(page)).toHaveText("Z");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Zara");
  await expect(sidebarName(page)).toHaveText("Zara");
});

test("every sidebar item navigates and only the current page is highlighted", async ({ page }) => {
  await asGuest(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Sections" });
  const items: [string, RegExp, string][] = [
    ["AI Mentor", /\/mentor$/, "Set up your session"],
    ["Practice Lab", /\/mentor\?tab=practice$/, "Run tests"],
    ["Learning Progress", /\/progress$/, "Your progress"],
    ["Chat History", /\/history$/, "Your conversations"],
    ["Settings", /\/settings$/, "Profile and preferences"],
    ["Dashboard", /\/dashboard$/, "Weekly activity"],
  ];
  for (const [label, url, text] of items) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByText(text).first()).toBeVisible();
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(nav.locator('[aria-current="page"]')).toHaveAccessibleName(label);
  }
  // Only one navigation bar: no old top bar.
  await expect(page.locator(".topbar")).toHaveCount(0);
});

test("Mentor and Practice Lab switch in place without losing the chat draft or lab code", async ({ page }) => {
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  const field = page.getByLabel("Question", { exact: true });
  await field.fill("Draft question");
  await page.getByRole("link", { name: "Practice Lab", exact: true }).click();
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(exercises[0].solution);
  await page.getByRole("link", { name: "AI Mentor", exact: true }).click();
  await expect(field).toHaveValue("Draft question");
  await page.getByRole("link", { name: "Practice Lab", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("n % 2 === 0");
  await expect(page.getByText("0 / 3 solved")).toBeVisible();
});

test("learning progress and chat history show real activity for a guest", async ({ page }) => {
  await asGuest(page);
  await page.goto("/progress");
  await expect(page.getByTestId("runs-total")).toHaveText("0");
  await expect(page.getByText(/No mistakes recorded/)).toBeVisible();
  await page.goto("/history");
  await expect(page.getByText(/No conversations yet/)).toBeVisible();

  await page.goto("/mentor?lab=sum");
  await page.getByText("Run tests").click();
  await expect(page.getByText(/passed$/)).toBeVisible();
  await page.route("**/api/chat", (route) => route.fulfill({ json: { reply: "Check the loop condition." } }));
  await page.getByRole("link", { name: "AI Mentor", exact: true }).click();
  await page.getByText("Start mentoring").click();
  await page.getByLabel("Question", { exact: true }).fill("Why is my sum wrong?");
  await page.getByText("Send", { exact: true }).click();
  await expect(page.getByText("Check the loop condition.")).toBeVisible();

  await page.getByRole("link", { name: "Learning Progress", exact: true }).click();
  await expect(page.getByTestId("runs-total")).toHaveText("1");
  const row = page.locator(".ex-table tr", { hasText: "Add the positive values" });
  await expect(row).toContainText("In progress");
  await expect(page.locator(".mistake-list")).toContainText("sumPositive([2,-1,3]) returned 4, expected 5");

  await page.getByRole("link", { name: "Chat History", exact: true }).click();
  await expect(page.locator(".question-list")).toContainText("Why is my sum wrong?");
  await page.getByRole("link", { name: "Continue conversation" }).click();
  await expect(page.getByText("Check the loop condition.")).toBeVisible();
});

test("mobile uses a hamburger drawer that closes after navigating, with no overflow", async ({ page }) => {
  await asGuest(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Sections" });
  await expect(nav.getByRole("link", { name: "Chat History" })).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeFocused();
  await nav.getByRole("link", { name: "Chat History" }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(nav.getByRole("link", { name: "Chat History" })).toBeHidden();
  for (const url of ["/history", "/progress", "/mentor", "/dashboard", "/settings"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBe(0);
  }
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  await expect(page.locator(".chat-head")).toBeVisible();
  const gap = await page.evaluate(() => {
    const top = document.querySelector(".shell-top")!.getBoundingClientRect();
    const head = document.querySelector(".chat-head")!.getBoundingClientRect();
    const chat = document.querySelector(".chat")!.getBoundingClientRect();
    return { below: head.top - top.bottom, fits: innerHeight - chat.bottom };
  });
  expect(gap.below).toBeGreaterThanOrEqual(0);
  expect(gap.fits).toBeGreaterThanOrEqual(0);
});
