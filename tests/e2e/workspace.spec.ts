import { expect, test, type Page } from "@playwright/test";
import type { ChatRequest } from "../../lib/types";
import { exercises } from "../../lib/exercises";

async function home(page: Page) {
  await page.goto("/mentor");
  await expect(page.getByText("Set up your session")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
async function checkWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}
async function replaceCode(page: Page, text: string) {
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}
async function capture(page: Page, name: string) {
  if (process.env.QA_SCREENSHOTS) {
    await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
  }
}

test("custom language and Roman Urdu, preserved code, hint and solution, tab recovery and clear", async ({
  page,
}) => {
  const requests: ChatRequest[] = [];
  await page.route("**/api/chat", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({
      json: { reply: "Loop ka pehla step check karo.\n\n```python\nprint(3)\n```" },
    });
  });
  await home(page);
  await capture(page, "setup");
  await page.getByLabel("Programming language").selectOption("Other");
  await page.getByLabel("Custom language").fill("Kotlin");
  await page.getByLabel("Programming language").selectOption("Python");
  await page.getByLabel("Explain in").selectOption("roman-urdu");
  await page.getByRole("button", { name: "Debug code" }).click();
  await page.getByText("Start mentoring").click();
  await page.getByText("Paste code").click();
  const snippet = "    if n:\n        return n\n    return 0\n";
  await page.getByLabel("Code snippet").fill(snippet);
  await page.getByLabel("Question", { exact: true }).fill("Yeh check karo");
  await page.getByText("Send", { exact: true }).click();
  await expect(page.getByText("Give me a hint")).toBeVisible();
  expect(requests[0].profile.explainIn).toBe("roman-urdu");
  expect(requests[0].messages[0]).toMatchObject({ codeSnippet: snippet });
  await capture(page, "session");
  await page.getByText("Give me a hint").click();
  await expect(page.getByText("Show solution")).toBeVisible();
  await page.getByText("Show solution").click();
  await expect(page.getByText("Loop ka pehla step check karo.")).toHaveCount(3);
  expect(requests.map((r) => r.mode)).toEqual(["coach", "hint", "solution"]);
  await page.reload();
  await expect(page.getByText("Yeh check karo")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear conversation" }).click();
  await page.reload();
  await expect(page.getByText("Paste code")).toBeVisible();
  await expect(page.getByText("Yeh check karo")).toHaveCount(0);
});

test("no key shows a helpful error and keeps the unsent draft", async ({ page }) => {
  await home(page);
  await page.getByText("Start mentoring").click();
  const field = page.getByLabel("Question", { exact: true });
  await field.fill("Explain a loop");
  const response = page.waitForResponse("**/api/chat");
  await field.press("Enter");
  expect((await response).status()).toBe(503);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("not configured");
  await expect(field).toHaveValue("Explain a loop");
  await page.getByText("Open practice lab").click();
  await expect(page.getByText("Run tests")).toBeVisible();
  await page.getByRole("link", { name: "AI Mentor", exact: true }).click();
  await expect(field).toHaveValue("Explain a loop");
});

test("real browser worker reports failures, solves cases and persists completion", async ({ page }) => {
  await home(page);
  await page.getByRole("link", { name: "Practice lab" }).click();
  await page.getByText("Run tests").click();
  await expect(page.getByText("0 / 4 passed")).toBeVisible();
  await expect(page.getByLabel("Failed")).toHaveCount(4);
  await page.getByText("Get a hint", { exact: false }).click();
  await page.getByRole("button", { name: "Roman Urdu", exact: true }).click();
  await expect(page.getByText(/Remainder kitna/)).toBeVisible();
  await capture(page, "practice");
  await replaceCode(page, exercises[0].solution);
  await page.getByText("Run tests").click();
  await expect(page.getByText("All tests passed!")).toBeVisible();
  await page.getByText("Next exercise").click();
  await expect(page.getByText("Add the positive values")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 / 3 solved")).toBeVisible();
});

test("mobile workspace and loop recovery", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await home(page);
  await checkWidth(page);
  await capture(page, "mobile");
  // Navigation lives in the hamburger drawer on small screens.
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Practice lab" }).click();
  await replaceCode(page, "function isEven(n) { while(true){} }");
  await page.getByText("Run tests").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Time limit");
  await checkWidth(page);
  await capture(page, "lab-mobile");
  await replaceCode(page, exercises[0].solution);
  await page.getByText("Run tests").click();
  await expect(page.getByText("All tests passed!")).toBeVisible();
});

test("lab shares one failed case for a hint only after the learner clicks", async ({ page }) => {
  const sent: ChatRequest[] = [];
  await page.route("**/api/chat", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { reply: "Think about the remainder." } });
  });
  await home(page);
  await page.getByRole("link", { name: "Practice lab" }).click();
  await page.getByText("Run tests").click();
  const ask = page.getByRole("button", { name: "Ask for an AI hint" });
  await expect(ask).toBeVisible();
  expect(sent).toHaveLength(0);
  await ask.click();
  await expect(page.getByText("Think about the remainder.")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0].messages).toHaveLength(1);
  expect(sent[0].mode).toBe("hint");
  expect(sent[0].messages[0]).toMatchObject({ codeSnippet: exercises[0].starter });
  expect(sent[0].messages[0].content).toContain("isEven(4), I expected true and got false");
  await replaceCode(page, exercises[0].solution);
  await expect(page.getByText("Think about the remainder.")).toBeHidden();
});
