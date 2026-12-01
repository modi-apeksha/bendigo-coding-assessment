import { expect, test, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../helper/a11y';
import { QuotePage } from '../helper/pages/quote-page';

/** Counts quote requests the browser sends, to prove invalid input never leaves the page. */
const countQuoteRequests = (page: Page): (() => number) => {
  let count = 0;
  page.on('request', (r) => {
    if (r.url().includes('/api/quotes')) count++;
  });
  return () => count;
};

test.describe('Quote form validation', () => {
  test('an empty form explains every field and sends nothing', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    const sent = countQuoteRequests(page);

    await quotePage.generateButton.click();

    await expect(page.getByText('Enter the loan amount as a number')).toBeVisible();
    await expect(page.getByText('Enter the loan term in months')).toBeVisible();
    await expect(page.getByText('Choose a risk band')).toBeVisible();
    await expect(quotePage.amount).toBeFocused();
    expect(sent()).toBe(0);
  });

  test('invalid input is caught in the browser and nothing is sent', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    const sent = countQuoteRequests(page);

    await quotePage.fill({ amount: '-100', term: '12.5' });
    await quotePage.generateButton.click();

    await expect(page.getByText('Loan amount must be at least $1,000')).toBeVisible();
    await expect(page.getByText('Loan term must be a whole number of months')).toBeVisible();
    await expect(quotePage.amount).toBeFocused();
    expect(sent()).toBe(0);
    await expectNoAccessibilityViolations(page);
  });

  test('values over the limits are rejected', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();

    await quotePage.fill({ amount: '10,000,000.01', term: '361' });
    await quotePage.generateButton.click();

    await expect(page.getByText('Loan amount must be no more than $10,000,000')).toBeVisible();
    await expect(page.getByText('Loan term must be no more than 360 months')).toBeVisible();
  });

  test('errors clear as each field is fixed, then the quote goes through', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.generateButton.click();
    await expect(page.getByText('Enter the loan amount as a number')).toBeVisible();

    await quotePage.amount.fill('25000');
    await expect(page.getByText('Enter the loan amount as a number')).toBeHidden();
    await quotePage.term.fill('60');
    await expect(page.getByText('Enter the loan term in months')).toBeHidden();
    await quotePage.riskBand.selectOption('LOW');
    await expect(page.getByText('Choose a risk band')).toBeHidden();

    await quotePage.submit();
    await expect(quotePage.totalCommission).toHaveText('$125.00');
  });

  test('the smallest allowed loan is accepted', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();

    await quotePage.fill({ amount: '1000', term: '1', band: 'LOW' });
    await quotePage.submit();

    await expect(quotePage.totalCommission).toHaveText('$5.00');
  });
});
