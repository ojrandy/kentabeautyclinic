import type { Page } from "@playwright/test";
import type { TestAccount } from "./db";

export async function signIn(page: Page, { email, password }: TestAccount) {
  await page.goto("/en/admin/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}
