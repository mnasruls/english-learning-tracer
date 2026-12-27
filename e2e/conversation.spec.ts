import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("a typed conversation ends with a report", async ({ page }) => {
  await logIn(page, "bicara");
  await page.goto("/conversation");
  await page.getByLabel("Ordering food").check();
  await page.getByLabel("Also one short correction as I go").check();
  await page.getByRole("button", { name: "Start talking" }).click();
  await expect(page.getByText("Welcome to our restaurant")).toBeVisible();

  const box = page.getByLabel("Your message");
  await box.fill("I want eat rice");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText('Correction: "I want eat" → "I want to eat"')).toBeVisible();
  await expect(page.getByText("1 of 20 messages")).toBeVisible();

  // A refused message can be changed.
  await box.fill("make it fail");
  await box.press("Enter");
  await expect(page.getByText("The AI declined")).toBeVisible();
  await page.getByRole("button", { name: "Change my message" }).click();
  await expect(box).toHaveValue("make it fail");
  await box.fill("She go to the kitchen");
  await box.press("Enter");
  await expect(page.getByText("2 of 20 messages")).toBeVisible();
  await box.fill("becaus I am hungry");
  await box.press("Enter");
  await expect(page.getByText("3 of 20 messages")).toBeVisible();
  await page.screenshot({ path: "test-results/chat.png" });

  await page.getByRole("button", { name: "Finish and get my report" }).click();
  await expect(page.getByRole("heading", { name: "2 mistakes" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Interaction")).toBeVisible();
});
