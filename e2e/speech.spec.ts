import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test.use({ permissions: ["microphone"], launchOptions: { args: ["--use-fake-device-for-media-stream"] } });

test("dictation is checked, and the page does not contain the answers", async ({ page }) => {
  await logIn(page, "tamu");
  await page.goto("/exercises/beginner-dictation-daily-life");
  expect(await page.content()).not.toContain("waiting for the bus");
  await page.getByLabel("Sentence 1").fill("I get up at sevn every day");
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByText(/% of the words correct/)).toBeVisible();
  await expect(page.locator("del", { hasText: "sevn" })).toBeVisible();
});

test("recording explains what is missing when Azure is not set up", async ({ page }) => {
  await logIn(page, "tamu");
  await page.goto("/exercises/beginner-read-my-home");
  await page.getByRole("button", { name: "Record" }).first().click();
  await expect(page.getByText("Pronunciation is not set up yet")).toBeVisible();
});

test("a pronunciation result shows weak words and gives tips", async ({ page }) => {
  await logIn(page, "adik");
  await page.goto("/history?skill=speaking");
  await page.getByRole("link", { name: /Sounds: think and sink/ }).first().click();
  await expect(page.getByRole("heading", { name: "Word by word" })).toBeVisible();
  await page.getByRole("button", { name: "Get tips for my weak sounds" }).click();
  await expect(page.getByText("Tongue between your teeth.")).toBeVisible();
  await page.screenshot({ path: "test-results/speaking.png", fullPage: true });
  await page.goto("/progress");
  await expect(page.getByText("Your weakest sounds")).toBeVisible();
});
