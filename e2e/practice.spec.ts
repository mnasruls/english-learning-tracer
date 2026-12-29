import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("placement test suggests a level", async ({ page }) => {
  await logIn(page, "adik");
  await page.getByRole("link", { name: "Start the test" }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "See my level" }).click();
  await expect(page.getByRole("heading", { name: "Suggested level: Beginner" })).toBeVisible();
  await page.getByRole("button", { name: "Use this level" }).click();
  await page.getByRole("link", { name: "Start practising" }).click();
  await expect(page.getByText("Your level")).toBeVisible();
});

test("a quiz is graded, and its answers are not in the page", async ({ page }) => {
  await logIn(page);
  await page.goto("/exercises/beginner-the-verb-to-be");
  expect(await page.content()).not.toContain("with he, she and it");
  const answers = ["is", "are", "Are", "am not", "is"];
  for (const [i, answer] of answers.entries()) {
    await page.locator(`input[name=q${i}][value="${answer}"]`).check();
  }
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText("4 of 5 correct")).toBeVisible();
  await expect(page.getByText("✗ Your answer: is")).toBeVisible();
  await page.getByRole("button", { name: /Explain my mistake/ }).click();
  await expect(page.getByText("I am not tired.")).toBeVisible();
  await page.getByRole("button", { name: /Jelaskan dalam bahasa Indonesia/ }).click();
  await expect(page.getByText("Pakai “am not”")).toBeVisible();
  await page.screenshot({ path: "test-results/explain.png", fullPage: true });
  await page.goto("/levels/beginner");
  await expect(page.getByText("Best 80%")).toBeVisible();
});

test("a lesson leads to its exercises, and back", async ({ page }) => {
  await logIn(page, "pelajar");
  await page.goto("/levels/beginner");
  await page.getByRole("link", { name: /Food and shopping.*0 of 2 done/ }).click();
  await expect(page.getByText("Keep the receipt, please.")).toBeVisible();
  await page.getByRole("button", { name: "Save to my words" }).nth(2).click();
  await expect(page.getByText("Saved to your words")).toBeVisible();
  await page.screenshot({ path: "test-results/lesson.png", fullPage: true });
  await page.getByRole("link", { name: "At the supermarket" }).click();
  await expect(page.getByText("Excuse me, where is the rice?")).toBeVisible();
  await page.getByRole("link", { name: "Lesson: Food and shopping" }).click();
  await expect(page.getByRole("heading", { name: "Food and shopping" })).toBeVisible();
  await page.goto("/lessons/advanced-inversion");
  await page.screenshot({ path: "test-results/lesson-grammar.png", fullPage: true });
  await page.goto("/levels/beginner");
  await page.screenshot({ path: "test-results/level.png" });
});

test("a writing draft survives a reload", async ({ page }) => {
  await logIn(page);
  await page.goto("/exercises/beginner-my-family");
  await page.getByLabel("Your text").fill("My family is small.");
  await expect(page.getByText(/^4 words/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Your text")).toHaveValue("My family is small.");
});
