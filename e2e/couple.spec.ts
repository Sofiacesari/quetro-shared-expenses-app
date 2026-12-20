import { expect, test } from "@playwright/test";
import { addExpense, debtsText, phone, signUp } from "./helpers";

// The brief's scenario: a couple splits $2.000, pays back in parts, and reaches zero — with
// cancel, an edit after a partial payment, the activity history and insights along the way.
test("couple: split, pay back in parts, settle", async ({ page: sofi, browser, baseURL }) => {
  const mateo = await phone(browser, baseURL);
  let groupUrl = "";
  let expenseUrl = "";

  await test.step("Sofi signs up and lands on an empty Home", async () => {
    await signUp(sofi, "Sofi", "sofi");
    await sofi.waitForURL("/");
    await expect(sofi.getByText("Start your first group")).toBeVisible();
  });

  await test.step("Sofi creates a group and Mateo joins with the invite link", async () => {
    await sofi.goto("/groups/new");
    await sofi.fill("input[name=name]", "Mateo & Sofi");
    await sofi.click('button:has-text("Create group")');
    await sofi.waitForURL(/\/groups\/[0-9a-f-]{36}\?new=1/);
    groupUrl = new URL(sofi.url()).pathname;
    const link = (await sofi.locator(".select-all").textContent())!.trim();
    await signUp(mateo, "Mateo", "mateo", "?next=" + encodeURIComponent(new URL(link).pathname));
    await mateo.waitForURL(/\/invite\//);
    await mateo.click('button:has-text("Join")');
    await mateo.waitForURL(/joined=1/);
  });

  await test.step("$2.000 split equally: Mateo owes $1.000", async () => {
    await addExpense(sofi, groupUrl, "2000", "Groceries");
    await mateo.goto("/");
    expect(await debtsText(mateo)).toContain("You owe Sofi $1.000");
  });

  await test.step("Mateo can't pay more than he owes, then pays $600", async () => {
    await mateo.click('section:has-text("Outstanding debts") a:has-text("Settle up")');
    await mateo.waitForURL(/\/settle\?/);
    await expect(mateo.locator("input[inputmode=decimal]")).toHaveValue("1000");
    await mateo.fill("input[inputmode=decimal]", "5000");
    await expect(mateo.getByText("The most that can be paid back here is $1.000.")).toBeVisible();
    await mateo.fill("input[inputmode=decimal]", "600");
    await expect(mateo.getByText("Remaining after this")).toBeVisible();
    await mateo.click('button:has-text("as paid")');
    await mateo.waitForURL(/settled=1/);
    await expect(mateo.getByText("Payment recorded")).toBeVisible();
    expect(await debtsText(mateo)).toContain("You owe Sofi $400");
  });

  await test.step("Only the person who recorded a payment can cancel it", async () => {
    await sofi.goto(groupUrl + "/balances");
    expect(await debtsText(sofi)).toContain("Mateo owes you $400");
    await sofi.locator('a[href^="/settlements/"]').first().click();
    await expect(sofi.getByText("Recorded by")).toBeVisible();
    await expect(sofi.getByRole("button", { name: "Cancel payment" })).toHaveCount(0);

    await mateo.goto(new URL(sofi.url()).pathname);
    await mateo.getByRole("button", { name: "Cancel payment" }).click();
    await mateo.locator("dialog").getByRole("button", { name: "Cancel payment" }).click();
    await mateo.waitForURL(/cancelled=1/);
    await expect(mateo.getByText("Cancelled by You")).toBeVisible();
    await mateo.goto(groupUrl + "/balances");
    expect(await debtsText(mateo)).toContain("You owe Sofi $1.000");
  });

  await test.step("Editing the expense after a partial payment leaves the payment alone", async () => {
    await mateo.click('section:has-text("Outstanding debts") a:has-text("Settle up")');
    await mateo.fill("input[inputmode=decimal]", "600");
    await mateo.click('button:has-text("as paid")');
    await mateo.waitForURL(/settled=1/);

    await sofi.goto(groupUrl);
    await sofi.locator('a[href^="/expenses/"]').first().click();
    await sofi.waitForURL(/\/expenses\/[0-9a-f-]{36}$/);
    expenseUrl = new URL(sofi.url()).pathname;
    await sofi.goto(expenseUrl + "/edit");
    await sofi.fill("input[inputmode=decimal] >> nth=0", "3000");
    await sofi.click('button:has-text("Save changes")');
    await sofi.waitForURL(/saved=1/);
    await sofi.goto(groupUrl + "/balances");
    expect(await debtsText(sofi)).toContain("Mateo owes you $900");
  });

  await test.step("Sofi marks the rest as paid: everyone is settled", async () => {
    await sofi.click('section:has-text("Outstanding debts") a:has-text("Mark as paid")');
    await expect(sofi.locator("input[inputmode=decimal]")).toHaveValue("900");
    await sofi.click('button:has-text("as paid")');
    await sofi.waitForURL(/settled=1/);
    await expect(sofi.getByText("Everyone is settled up")).toBeVisible();
    await mateo.goto(expenseUrl);
    await expect(mateo.getByText("You and Sofi are settled up in this group.")).toBeVisible();
  });

  await test.step("History and insights tell the same story", async () => {
    await sofi.goto("/activity");
    await expect(sofi.getByText("Mateo joined")).toBeVisible();
    await expect(sofi.locator('a[href^="/settlements/"]')).toHaveCount(3);
    await sofi.goto("/activity/insights");
    await expect(sofi.getByText("Your share", { exact: true })).toBeVisible();
    await expect(sofi.getByText("1 expense · This month")).toBeVisible();
    await expect(sofi.getByText("$1.500").first()).toBeVisible();
  });
});
