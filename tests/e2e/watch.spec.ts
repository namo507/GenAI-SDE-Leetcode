import { expect, test } from "@playwright/test";

const PROGRESS_KEY = "techprep-os:progress:v1";

test("lesson library filters and opens a lesson", async ({ page }) => {
  await page.goto("/watch");
  const status = page.getByRole("status").filter({ hasText: /lessons ·/ });
  await expect(status).toHaveText(/^124 of 124 lessons · 0 watched$/);
  await page.getByLabel("Category").selectOption({ label: "Interviews and capstones" });
  await expect(status).toHaveText(/^4 of 124 lessons/);
  await page.getByLabel("Find a lesson").fill("behavioral stories");
  await expect(status).toHaveText(/^1 of 124 lessons/);
  await page.getByRole("link", { name: /Behavioral stories with STAR/ }).click();
  await expect(page).toHaveURL(/\/watch\/behavioral-star$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Behavioral stories with STAR");
});

test("player plays, pauses, steps chapters and saves the position", async ({ page }) => {
  await page.goto("/watch/sliding-window");
  const player = page.getByRole("region", { name: "Animated lesson: Two pointers and sliding windows" });
  // Narration off keeps the clock independent of the machine's speech voices.
  const voice = player.locator(".tp-player__overlay").getByRole("button", { name: /^Voice (on|off)$/ });
  if ((await voice.count()) && (await voice.getAttribute("aria-pressed")) === "true") await voice.click();
  await player.locator(".tp-player__overlay").getByRole("button", { name: "Play lesson" }).click();
  const position = player.getByRole("slider", { name: "Lesson position" });
  await expect.poll(async () => Number(await position.inputValue()), { timeout: 10_000 }).toBeGreaterThan(1000);
  await player.getByRole("button", { name: "Pause lesson" }).click();
  await expect(player.getByRole("button", { name: "Play lesson" })).toBeVisible();

  const chapters = page.getByRole("region", { name: "Chapters" }).getByRole("button");
  await chapters.first().click();
  await expect(chapters.first()).toHaveAttribute("aria-current", "step");
  await player.getByRole("button", { name: "Next chapter" }).click();
  await expect(chapters.nth(1)).toHaveAttribute("aria-current", "step");
  await expect(position).toHaveAttribute("aria-valuetext", /chapter 2 of 12/);
  await chapters.nth(4).click();
  await expect(chapters.nth(4)).toHaveAttribute("aria-current", "step");

  await player.getByRole("button", { name: "Captions" }).click();
  await expect(player.getByRole("button", { name: "Captions" })).toHaveAttribute("aria-pressed", "false");

  await player.getByRole("button", { name: "Play lesson" }).click();
  await player.getByRole("button", { name: "Pause lesson" }).click();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).watched["sliding-window"], PROGRESS_KEY);
  expect(saved.position).toBeGreaterThan(0);
  expect(saved.done).toBe(false);
});

test("slide deck thumbnails jump the player to their chapter", async ({ page }) => {
  await page.goto("/watch/sliding-window");
  const deck = page.getByRole("region", { name: "Slides and speaker notes" });
  await deck.getByRole("button", { name: /^Play from chapter 3:/ }).click();
  await expect(page.getByRole("region", { name: "Chapters" }).getByRole("button").nth(2)).toHaveAttribute("aria-current", "step");
});

test("checkpoint question records an attempt", async ({ page }) => {
  await page.goto("/watch/sliding-window");
  const check = page.getByRole("region", { name: /^On 'abba'/ });
  await check.getByLabel("Stay at 2, because the old a is outside the window").check();
  await check.getByRole("radio", { name: "Fairly sure" }).check({ force: true });
  await check.getByRole("button", { name: "Check answer" }).click();
  await expect(check.getByText("Correct", { exact: true })).toBeVisible();
  const attempts = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).attempts as { itemId: string; correct: boolean }[], PROGRESS_KEY);
  expect(attempts.some((a) => a.itemId === "watch-sliding-window" && a.correct)).toBe(true);
});

test("transcript lists the narration for every chapter", async ({ page }) => {
  await page.goto("/watch/sliding-window");
  await page.getByText(/^Read the full narration, \d+ lines in 12 chapters$/).click();
  const transcript = page.getByRole("region", { name: "Transcript" });
  await expect(transcript.getByRole("heading", { level: 3 })).toHaveCount(12);
  await expect(transcript.getByRole("heading", { name: /When should this come to mind\?/ })).toBeVisible();
});

test("pattern finder narrows patterns by what you notice", async ({ page }) => {
  await page.goto("/watch/patterns");
  const status = page.getByRole("status").filter({ hasText: /patterns$/ });
  await expect(status).toHaveText("124 of 124 patterns");
  await page.getByLabel("What do you notice in the problem?").fill("contiguous");
  await expect(status).not.toHaveText("124 of 124 patterns");
  await expect(page.getByRole("heading", { name: "A sliding window", exact: true, level: 3 })).toBeVisible();
  await page.getByRole("link", { name: /Watch the lesson/ }).first().click();
  await expect(page).toHaveURL(/\/watch\/[a-z0-9-]+$/);
});
