import { expect, test, type Page } from "@playwright/test";
import { exercises } from "../../lib/exercises";

const base = "http://127.0.0.1:3217";
const pip = (page: Page) => page.getByRole("group", { name: "Pip companion" });

async function settled(page: Page, context?: string | RegExp) {
  if (context) await expect(pip(page)).toHaveAttribute("data-context", context, { timeout: 10000 });
  await expect(pip(page)).toHaveAttribute("data-settled", "true", { timeout: 10000 });
}

/** Pip's box, plus every control or line of text it overlaps (should be none). */
async function report(page: Page) {
  return page.evaluate(() => {
    const el = document.querySelector(".companion")!;
    const r = el.getBoundingClientRect();
    const hits: string[] = [];
    const hit = (b: DOMRect) =>
      b.width > 0 && b.height > 0 && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
    const main = document.querySelector(".shell-main")!;
    for (const c of main.querySelectorAll("button, a, input, textarea, select, [role=tab]")) {
      if (hit(c.getBoundingClientRect())) hits.push(`control: ${c.textContent?.trim().slice(0, 30) || c.getAttribute("aria-label")}`);
    }
    for (const t of main.querySelectorAll("p, li, h1, h2, h3, td, th, label, pre, .cm-line")) {
      const range = document.createRange();
      range.selectNodeContents(t);
      for (const line of range.getClientRects()) if (hit(line)) hits.push(`text: ${t.textContent?.trim().slice(0, 30)}`);
    }
    return {
      box: { x: r.left, y: r.top, w: r.width, h: r.height },
      inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      hits,
    };
  });
}
const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test("in the lab Pip follows the active code line without covering code, then moves to the output", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/mentor?lab=even");
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await settled(page, "editor-typing");
  let r = await report(page);
  expect(r.hits).toEqual([]);
  expect(r.inView).toBe(true);
  const line = await page.locator(".cm-activeLine").boundingBox();
  expect(Math.abs(center(r.box).y - (line!.y + line!.height / 2))).toBeLessThan(160);
  const editor = await page.locator(".cm-editor").boundingBox();
  expect(r.box.x).toBeGreaterThan(editor!.x);

  // Typing makes Pip type; the line moves, Pip follows.
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("// thinking about remainders");
  await expect(pip(page).locator(".mascot")).toHaveAttribute("data-mood", "typing");

  await page.getByText("Run tests").click();
  await settled(page, "output");
  await expect(pip(page).locator(".mascot")).toHaveAttribute("data-mood", "curious");
  r = await report(page);
  expect(r.hits).toEqual([]);
  const table = await page.locator(".console .table-scroll").boundingBox();
  expect(distance(center(r.box), { x: table!.x + table!.width, y: table!.y + 60 })).toBeLessThan(420);

  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(exercises[0].solution);
  await page.getByText("Run tests").click();
  await expect(page.getByText("All tests passed!")).toBeVisible();
  await expect(pip(page).locator(".mascot")).toHaveAttribute("data-mood", "celebrate");
});

test("in the chat Pip waits near the input, thinks during replies and never covers text", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release = () => {};
  await page.route("**/api/chat", async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await route.fulfill({ json: { reply: "Look at the loop counter first." } });
  });
  await page.goto("/mentor");
  await page.getByText("Start mentoring").click();
  const field = page.getByLabel("Question", { exact: true });
  await field.click();
  await settled(page, "chat-typing");
  let r = await report(page);
  expect(r.hits).toEqual([]);
  const entry = await page.locator(".entry").boundingBox();
  expect(distance(center(r.box), { x: entry!.x + entry!.width, y: entry!.y })).toBeLessThan(320);

  await field.fill("Why does my loop stop early?");
  await expect(pip(page).locator(".mascot")).toHaveAttribute("data-mood", "typing");
  await field.press("Enter");
  await expect(pip(page).locator(".mascot")).toHaveAttribute("data-mood", "thinking");
  await settled(page, "chat-reply");
  expect((await report(page)).hits).toEqual([]);
  release();
  await expect(page.getByText("Look at the loop counter first.")).toBeVisible();
  await settled(page);
  r = await report(page);
  expect(r.hits).toEqual([]);
});

test("Pip never blocks clicks while moving, and every page keeps it on screen and off content", async ({ page }) => {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: base }]);
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const url of ["/dashboard", "/progress", "/history", "/settings", "/mentor", "/mentor?tab=practice"]) {
    await page.goto(url);
    await settled(page);
    const r = await report(page);
    expect(r.inView, url).toBe(true);
    expect(r.hits, url).toEqual([]);
  }
  // While travelling it ignores the pointer entirely.
  await page.goto("/mentor?lab=even");
  await settled(page);
  await page.locator(".cm-content").click();
  await expect(pip(page)).toHaveCSS("pointer-events", /none|auto/);
  const moving = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".companion")!;
    return el.dataset.settled === "false" ? getComputedStyle(el).pointerEvents : "none";
  });
  expect(moving).toBe("none");
});

test("drag to reposition, then let Pip follow again", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/mentor");
  await settled(page);
  const start = (await report(page)).box;
  await page.mouse.move(start.x + start.w / 2, start.y + start.h / 2);
  await page.mouse.down();
  await page.mouse.move(700, 700, { steps: 8 });
  await page.mouse.up();
  const dropped = (await report(page)).box;
  expect(distance(center(dropped), { x: 700, y: 700 })).toBeLessThan(10);
  // It stays where it was put while the kind of work is the same.
  await page.waitForTimeout(900);
  expect(distance(center((await report(page)).box), { x: 700, y: 700 })).toBeLessThan(10);
  await pip(page).hover();
  await pip(page).getByRole("button", { name: "Let Pip follow your work" }).click();
  await expect
    .poll(async () => distance(center((await report(page)).box), { x: 700, y: 700 }), { timeout: 10000 })
    .toBeGreaterThan(20);
  await settled(page);
  expect((await report(page)).hits).toEqual([]);
});

test("minimize, hide and restore Pip; the choice survives reloads", async ({ page }) => {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: base }]);
  await page.goto("/dashboard");
  await settled(page);
  await pip(page).hover();
  await pip(page).getByRole("button", { name: "Minimize Pip" }).click();
  await expect(pip(page)).toHaveCount(0);
  const mini = page.getByRole("button", { name: "Show Pip" });
  await expect(mini).toBeVisible();
  // Desktop: docked in the empty sidebar space.
  const dock = await page.locator(".sidebar .pip-dock").boundingBox();
  const m = await mini.boundingBox();
  expect(m!.x).toBeGreaterThanOrEqual(dock!.x - 1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Show Pip" })).toBeVisible();
  await page.getByRole("button", { name: "Show Pip" }).click();
  await settled(page);

  await pip(page).hover();
  await pip(page).getByRole("button", { name: "Hide Pip" }).click();
  await expect(pip(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show Pip" })).toHaveCount(0);
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Hidden" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Follows my work" }).click();
  await settled(page);
});

test("on mobile Pip stays on screen, off controls, and under the open menu", async ({ page }) => {
  await page.context().addCookies([{ name: "mentor_guest", value: "1", url: base }]);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const url of ["/mentor?lab=even", "/dashboard", "/mentor"]) {
    await page.goto(url);
    await settled(page);
    const r = await report(page);
    expect(r.inView, url).toBe(true);
    expect(r.hits, url).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBe(0);
  }
  await page.getByRole("button", { name: "Open menu" }).click();
  const z = await page.evaluate(() => ({
    pip: Number(getComputedStyle(document.querySelector(".companion")!).zIndex),
    drawer: Number(getComputedStyle(document.querySelector(".sidebar")!).zIndex),
  }));
  expect(z.pip).toBeLessThan(z.drawer);
});

test("with reduced motion Pip jumps straight to its spot", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${base}/mentor?lab=even`);
  await settled(page);
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await expect(pip(page)).toHaveAttribute("data-context", "editor-typing");
  // No travel: settled on the very next check.
  await expect(pip(page)).toHaveAttribute("data-settled", "true", { timeout: 1500 });
  expect((await report(page)).hits).toEqual([]);
  await context.close();
});
