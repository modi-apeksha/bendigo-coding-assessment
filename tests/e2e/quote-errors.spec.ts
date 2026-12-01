import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../helper/a11y';
import { QuotePage } from '../helper/pages/quote-page';

/** What a staff member sees when the quote service fails, and how they recover. */
test.describe('Quote errors and recovery', () => {
  test('vendor error: shows a friendly message, then Try again succeeds', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.forceScenario('server-error');

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.error).toContainText("We couldn't generate a quote");
    await expect(quotePage.errorReference).toHaveText(/\S+/);
    await expectNoAccessibilityViolations(page);

    await quotePage.clearScenario();
    await quotePage.retryButton.click();

    await expect(quotePage.result).toBeVisible();
    await expect(quotePage.error).toBeHidden();
  });

  test('vendor unavailable: same friendly message, no technical detail', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.forceScenario('unavailable');

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.error).toContainText("We couldn't generate a quote");
    await expect(quotePage.error).not.toContainText(/503|VENDOR|Simulated/);
  });

  test('vendor timeout: the user is told it took too long', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.forceScenario('timeout');

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.generateButton).toBeDisabled();
    await expect(quotePage.error).toContainText('The quote is taking too long', {
      timeout: 10_000,
    });
    await expect(quotePage.generateButton).toBeEnabled();
  });

  test('malformed vendor response is treated as an error, not shown to the user', async ({
    page,
  }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.forceScenario('malformed-response');

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.error).toContainText("We couldn't generate a quote");
    await expect(quotePage.result).toBeHidden();
  });

  test('server unreachable: the user is told to check their connection', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await page.route('**/api/quotes', (route) => route.abort('connectionrefused'));

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.error).toContainText("Can't connect");
    await expect(quotePage.retryButton).toBeVisible();
  });

  test('a failed request hides the previous quote so it is not mistaken for current', async ({
    page,
  }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.fill();
    await quotePage.submit();
    await expect(quotePage.result).toBeVisible();

    await quotePage.forceScenario('server-error');
    await quotePage.fill({ amount: '500000' });
    await quotePage.submit();

    await expect(quotePage.error).toBeVisible();
    await expect(quotePage.result).toBeHidden();
  });
});
