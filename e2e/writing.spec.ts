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
