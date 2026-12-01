import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../helper/a11y';
import { QuotePage } from '../helper/pages/quote-page';

/** A staff member getting quotes: the main journey through the real web app, BFF and vendor. */
test.describe('Quote journey', () => {
  test('happy path: shows the quote and sends the right payload', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await expectNoAccessibilityViolations(page);

    await quotePage.fill({ amount: '350,000', term: '360', band: 'HIGH' });
    const request = await quotePage.submit();

    expect(request.postDataJSON()).toEqual({
      loanAmount: 350000,
      loanTermInMonths: 360,
      riskBand: 'HIGH',
    });
    // The browser only ever talks to our own origin, never the vendor, and holds no api-key.
    expect(new URL(request.url()).pathname).toBe('/api/quotes');
    expect(request.headers()['api-key']).toBeUndefined();

    await expect(quotePage.result).toBeVisible();
    await expect(quotePage.result).toContainText(
      'For a $350,000.00 loan over 360 months, high risk.',
    );
    await expect(quotePage.totalCommission).toHaveText('$3,500.00');
    await expect(quotePage.commissionRate).toHaveText('1.00%');
    await expect(quotePage.quoteId).toHaveText(/^[0-9a-f-]{36}$/);
    await expectNoAccessibilityViolations(page);
  });

  const bands = [
    { band: 'LOW', rate: '0.50%', total: '$1,250.00' },
    { band: 'MEDIUM', rate: '0.75%', total: '$1,875.00' },
    { band: 'HIGH', rate: '1.00%', total: '$2,500.00' },
  ] as const;
  for (const { band, rate, total } of bands) {
    test(`prices a $250,000 loan in the ${band} risk band at ${rate}`, async ({ page }) => {
      const quotePage = new QuotePage(page);
      await quotePage.goto();

      await quotePage.fill({ amount: '250000', term: '300', band });
      await quotePage.submit();

      await expect(quotePage.commissionRate).toHaveText(rate);
      await expect(quotePage.totalCommission).toHaveText(total);
    });
  }

  test('a new quote replaces the previous one', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();

    await quotePage.fill({ amount: '100000', term: '120', band: 'LOW' });
    await quotePage.submit();
    await expect(quotePage.totalCommission).toHaveText('$500.00');
    const firstQuoteId = await quotePage.quoteId.textContent();

    await quotePage.fill({ amount: '200000', term: '240', band: 'HIGH' });
    await quotePage.submit();

    await expect(quotePage.result).toContainText(
      'For a $200,000.00 loan over 240 months, high risk.',
    );
    await expect(quotePage.totalCommission).toHaveText('$2,000.00');
    await expect(quotePage.quoteId).not.toHaveText(firstQuoteId ?? '');
    await expect(quotePage.result).toHaveCount(1);
  });

  test('works with the keyboard only', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();

    await quotePage.amount.focus();
    await page.keyboard.type('500000');
    await page.keyboard.press('Tab');
    await page.keyboard.type('300');
    await page.keyboard.press('Tab');
    await quotePage.riskBand.selectOption('LOW');
    await page.keyboard.press('Tab');
    await expect(quotePage.generateButton).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(quotePage.totalCommission).toHaveText('$2,500.00');
  });
});
