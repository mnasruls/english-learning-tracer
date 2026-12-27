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
  await page.goto("/levels/beginner");
  await expect(page.getByText("Best 80%")).toBeVisible();
});

test("a writing draft survives a reload", async ({ page }) => {
  await logIn(page);
  await page.goto("/exercises/beginner-my-family");
  await page.getByLabel("Your text").fill("My family is small.");
  await expect(page.getByText(/^4 words/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Your text")).toHaveValue("My family is small.");
});
