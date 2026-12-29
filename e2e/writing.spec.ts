import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("a writing is checked and shows its mistakes", async ({ page }) => {
  await logIn(page);
  await page.goto("/exercises/beginner-my-morning");
  await page.getByLabel("Your text").fill("She go to school every day becaus she likes it very much.");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Checking your writing…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "2 mistakes" })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("mark").first()).toContainText("She go");
  await expect(page.getByText("A2 low")).toBeVisible();
  await page.screenshot({ path: "test-results/writing.png", fullPage: true });

  await page.goto("/exercises/beginner-my-morning");
  await expect(page.getByLabel("Your text")).toHaveValue("");
});

test("a text is fixed and compared with the first version", async ({ page }) => {
  await logIn(page, "tulis");
  await page.goto("/exercises/beginner-my-morning");
  await page.getByLabel("Your text").fill("She go to school every day becaus she likes it very much.");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.getByRole("link", { name: "Fix my text" }).click({ timeout: 10_000 });

  const box = page.getByLabel("Your text");
  await expect(box).toHaveValue(/^She go to school/);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("This is still the same text")).toBeVisible();
  await expect(box).toHaveValue(/^She go to school/);
  await page.getByText("Show the answer").first().click();
  await expect(page.getByText("She goes")).toBeVisible();
  await page.screenshot({ path: "test-results/rewrite.png", fullPage: true });
  await box.fill("She goes to school every day becaus she likes it very much.");
  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByText("1 of 2 mistakes fixed")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("✗ Still there")).toBeVisible();
  await page.screenshot({ path: "test-results/compare.png", fullPage: true });
  await page.getByRole("link", { name: "Earlier version" }).click();
  await expect(page.getByRole("link", { name: "Your rewrite" })).toBeVisible();
  await page.goto("/history");
  await expect(page.getByText("Rewrite", { exact: true })).toBeVisible();
});

test("today's plan is ticked off", async ({ page }) => {
  await logIn(page, "rencana");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today’s plan 0 of 2 done" })).toBeVisible();
  const plan = page.getByRole("region", { name: /Today’s plan/ });
  await plan.getByRole("link").first().click();
  await page.locator("input[type=radio]").first().check();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText(/of \d+ correct/)).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today’s plan 1 of 2 done" })).toBeVisible();
  await expect(plan.getByText("✓ Done")).toBeVisible();
  await page.screenshot({ path: "test-results/plan.png", fullPage: true });
});
