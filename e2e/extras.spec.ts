import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("a word from a reading is saved and reviewed", async ({ page }) => {
  await logIn(page, "kata");
  await page.goto("/exercises/beginner-a-day-at-the-market");
  await page.getByText("Save a word from this text").click();
  await page.getByLabel("Word or phrase").fill("expensive");
  await page.getByLabel("Meaning").fill("costs a lot");
  await page.getByRole("button", { name: "Save word" }).click();
  await expect(page.getByText("Saved “expensive”")).toBeVisible();

  await page.goto("/words");
  await expect(page.getByText(/She likes mangoes, but today they are expensive/)).toBeVisible();
  await page.getByRole("link", { name: "Review 1 word" }).click();
  await page.getByRole("button", { name: "Show the answer" }).click();
  await expect(page.getByText("costs a lot")).toBeVisible();
  await page.getByRole("button", { name: "Easy" }).click();
  await expect(page.getByRole("heading", { name: "All words reviewed" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("today’s goal reached")).toBeVisible();
});

test("settings change the colours and sharing, and data can be downloaded", async ({ page }) => {
  await logIn(page, "atur");
  await page.goto("/settings");
  await page.getByLabel("Colours").selectOption("dark");
  await page.getByLabel(/Share my progress/).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.getByLabel(/Share my progress/)).toBeChecked();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  expect((await download).suggestedFilename()).toBe("english-tracker.json");
  await page.goto("/");
  await page.screenshot({ path: "test-results/home-dark.png" });
});

test("a quiz is made from the user's own mistakes", async ({ page }) => {
  await logIn(page, "adik");
  await page.goto("/progress");
  await page.getByRole("button", { name: "Make a quiz from my mistakes" }).click();
  await expect(page.getByRole("heading", { name: "Verb tense" })).toBeVisible();
  for (const i of [0, 1, 2]) await page.locator(`input[name=q${i}][value=have]`).check();
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText("3 of 3 correct")).toBeVisible();
  await page.getByRole("button", { name: "This question is wrong" }).first().click();
  await expect(page.getByText("2 of 2 correct")).toBeVisible();
});
