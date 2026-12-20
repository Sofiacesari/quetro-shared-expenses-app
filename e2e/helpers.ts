import { devices, expect, type Browser, type Page } from "@playwright/test";

export const PASSWORD = "long-enough-pw";
const run = Date.now().toString(36);
export const email = (who: string) => `e2e-${run}-${who}@quetro.test`;

/** A second, separate phone (its own cookies), e.g. the other person in the couple. */
export async function phone(browser: Browser, baseURL: string | undefined) {
  const ctx = await browser.newContext({
    ...(await import("@playwright/test")).devices["iPhone 13"],
    baseURL,
  });
  return ctx.newPage();
}

export async function signUp(page: Page, name: string, who: string, next = "") {
  await page.goto("/signup" + next);
  await page.fill("input[name=name]", name);
  await page.fill("input[name=email]", email(who));
  await page.fill("input[name=password]", PASSWORD);
  await page.click('button:has-text("Create account")');
}

export async function addExpense(page: Page, groupUrl: string, amount: string, what: string) {
  await page.goto(groupUrl + "/expenses/new");
  await page.fill("input[inputmode=decimal]", amount);
  await page.fill('input[placeholder="What was it for?"]', what);
  await page.click('button:has-text("Add expense")');
  await page.waitForURL(/added=1/);
}

/** The "Outstanding debts" card's text, once the page has finished streaming. */
export async function debtsText(page: Page) {
  const section = page.locator("section", { hasText: "Outstanding debts" });
  await expect(section).toBeVisible();
  return (await section.innerText()).replace(/\s+/g, " ");
}
