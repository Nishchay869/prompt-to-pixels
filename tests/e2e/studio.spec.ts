import { expect, test } from "@playwright/test";

test("prompt → clarifying question (OpenUI form) → images with cost", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Say it once/ })).toBeVisible();

  const prompt = page.getByRole("textbox", { name: "Prompt" });
  await prompt.fill("A hero image for my candle brand");
  await prompt.press("Enter");
  await page.waitForURL(/\/c\//);

  // The agent asks a question, rendered as an OpenUI form.
  const form = page.locator("[data-openui-form]");
  await expect(form).toBeVisible();
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(form.getByText(/to continue/)).toBeVisible(); // validation
  await form.getByRole("button", { name: /Portrait 9:16/ }).click();
  await form.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByAltText("Generated image").first()).toBeVisible();
  await expect(page.getByText(/in Portrait 9:16/)).toBeVisible(); // answer reached the agent
  await expect(page.getByText("charged")).toBeVisible(); // per-run cost

  // Saved in history and the gallery.
  await expect(page.locator("aside nav a[href^='/c/']")).toHaveCount(1);
  await page.getByRole("button", { name: "My creations" }).first().click();
  await expect(page.getByRole("button", { name: /^Use$/ }).first()).toBeVisible();
});

test("editable plan: edit steps, save, approve and run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Plan first/ }).click();
  const prompt = page.getByRole("textbox", { name: "Prompt" });
  await prompt.fill("A launch visual for a ceramic mug brand");
  await prompt.press("Enter");
  await page.waitForURL(/\/c\//);

  await expect(page.getByRole("button", { name: "Approve & run" })).toBeVisible();
  await page.getByRole("button", { name: "Edit plan" }).click();
  await page.getByLabel("Step 2").fill("Generate 3 warm variations");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByLabel("Step 4").fill("Animate the best one");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("rev 2")).toBeVisible();

  await page.getByRole("button", { name: "Approve & run" }).click();
  await expect(page.getByText(/Running your plan \(4 steps\)/)).toBeVisible();
  await expect(page.getByText(/Generate 3 warm variations/).last()).toBeVisible();
  await expect(page.getByAltText("Generated image").first()).toBeVisible();
});

test("login page explains guest mode when accounts are off", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByText(/Accounts aren.t set up/)).toBeVisible();
  await page.getByRole("link", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL("/");
});
