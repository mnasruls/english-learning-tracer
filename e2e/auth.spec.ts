import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("private pages need a login, and logout ends it", async ({ page }) => {
  await page.goto("/levels/beginner");
  await expect(page).toHaveURL(/login/);

  await page.getByLabel("Username").fill("budi");
  await page.getByLabel("Password").fill("wrong password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Wrong username or password.")).toBeVisible();

  await logIn(page, "BUDI");
  await page.goto("/levels");
  await expect(page.getByRole("link", { name: /Professional/ })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto("/levels");
  await expect(page).toHaveURL(/login/);
});
