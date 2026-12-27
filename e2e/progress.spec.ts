import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("the progress page shows charts and writes the weekly report", async ({ page }) => {
  await logIn(page, "adik");
  await page.goto("/progress");
  await expect(page.getByRole("heading", { name: "Weekly report" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("▲ Improving").first()).toBeVisible();
  await expect(page.getByRole("img", { name: /Grammar scores/ })).toBeVisible();
  await expect(page.getByText("Articles (a, an, the)")).toBeVisible();
  await page.screenshot({ path: "test-results/progress.png", fullPage: true });
});

test("a new user sees what to do first", async ({ page }) => {
  await logIn(page, "baru");
  await page.goto("/progress");
  await expect(page.getByRole("link", { name: "Choose an exercise" })).toBeVisible();
});
