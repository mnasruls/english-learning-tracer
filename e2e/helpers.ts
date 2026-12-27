import { expect, type Page } from "@playwright/test";

export async function logIn(page: Page, username = "budi") {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("e2e password 123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/login/);
}
