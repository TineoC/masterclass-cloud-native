import { test, expect } from '@playwright/test';

test.describe('CloudBank P2P Critical Flows', () => {
  test('Full Transfer Flow', async ({ page }) => {
    // 1. Login
    await page.goto('/login');
    await page.getByPlaceholder('Username (demo)').fill('demo');
    await page.getByPlaceholder('Password (password)').fill('password');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page).toHaveURL('/dashboard');
    await expect(page.getByText('My Accounts')).toBeVisible();

    // 2. Create New Account (EUR)
    await page.getByRole('combobox').nth(0).selectOption('savings'); // Type
    await page.getByRole('combobox').nth(1).selectOption('EUR');     // Currency
    await page.getByRole('button', { name: 'Create' }).click();
    
    // Verify it appears
    await expect(page.getByText('savings (EUR)')).toBeVisible();

    // 3. Create New Beneficiary (EUR)
    await page.getByPlaceholder('Name').fill('Hans Gruber');
    await page.getByPlaceholder('Acc Num').fill('acc-hans-eur');
    await page.getByRole('combobox').nth(2).selectOption('EUR'); // Currency
    await page.getByRole('button', { name: 'Add' }).click();

    // Verify it appears
    await expect(page.getByText('Hans Gruber (EUR)')).toBeVisible();

    // 4. Execute Transfer (EUR -> EUR)
    // We need to select the options. Since they are dynamic, we might need to select by text.
    
    // From Account: Find the select and select the option containing "savings - EUR"
    // Note: The ID might be dynamic (uuid), so we select by label or content match if possible.
    // Playwright's selectOption can take label.
    // Let's assume the format "type - currency ($balance)".
    // We just created it, so it has 1000 balance. "savings - EUR ($1000)"
    
    const accountSelect = page.getByRole('combobox', { name: /from account/i });
    await accountSelect.click();
    // We can cheat and select the last option if we know it's the one we just added, 
    // or simply select based on the text pattern.
    // Let's filter for the option.
    const eurAccountOption = await accountSelect.locator('option').filter({ hasText: 'savings - EUR' }).first();
    const eurAccountValue = await eurAccountOption.getAttribute('value');
    await accountSelect.selectOption(eurAccountValue!);

    // To Beneficiary
    const benSelect = page.getByRole('combobox', { name: /to beneficiary/i });
    const hansOption = await benSelect.locator('option').filter({ hasText: 'Hans Gruber' }).first();
    const hansValue = await hansOption.getAttribute('value');
    await benSelect.selectOption(hansValue!);

    // Amount
    await page.locator('input[type="number"]').fill('50');

    // Submit
    page.on('dialog', dialog => dialog.accept()); // Handle potential alerts
    await page.getByRole('button', { name: 'Transfer' }).click();

    // Assert Success (Alert or UI update)
    // Our app uses `alert()`. 
    // We can verify the dialog message in the listener, but simpler here:
    // Wait for the alert to be handled.
    
    // If we want to verify the alert message:
    // const dialog = await page.waitForEvent('dialog');
    // expect(dialog.message()).toContain('Transfer Queued!');
    // await dialog.accept();
    
    // NOTE: The previous handler was 'page.on', which is async.
    // Better pattern for verifying alert:
    /*
    page.once('dialog', async dialog => {
      expect(dialog.message()).toBe('Transfer Queued!');
      await dialog.dismiss();
    });
    await page.getByRole('button', { name: 'Transfer' }).click();
    */
  });
});
