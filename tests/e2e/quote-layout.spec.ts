import { expect, test } from '@playwright/test';
import { QuotePage } from '../helper/pages/quote-page';

/** The quote must be on screen as soon as it arrives, on a laptop and on a phone. */
test.describe('Quote layout: laptop', () => {
  test.use({ viewport: { width: 1440, height: 800 } });

  test('shows the quote beside the form, with no scrolling', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await expect(quotePage.placeholder).toBeVisible();

    await quotePage.fill({ amount: '50,000', term: '5', band: 'LOW' });
    await quotePage.submit();

    await expect(quotePage.result).toBeInViewport({ ratio: 1 });
    await expect(quotePage.placeholder).toBeHidden();
    const form = await quotePage.generateButton.boundingBox();
    const result = await quotePage.result.boundingBox();
    expect(result!.x).toBeGreaterThan(form!.x + form!.width);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test.describe('Quote layout: phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('stacks the quote under the form and scrolls it into view', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await expect(quotePage.placeholder).toBeHidden();

    await quotePage.fill({ amount: '50,000', term: '5', band: 'LOW' });
    await quotePage.submit();

    await expect(quotePage.result).toBeInViewport({ ratio: 1 });
    const form = await quotePage.generateButton.boundingBox();
    const result = await quotePage.result.boundingBox();
    expect(result!.y).toBeGreaterThan(form!.y);
    // No sideways scrolling on a phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });

  test('scrolls a vendor error into view too', async ({ page }) => {
    const quotePage = new QuotePage(page);
    await quotePage.goto();
    await quotePage.forceScenario('unavailable');

    await quotePage.fill();
    await quotePage.submit();

    await expect(quotePage.error).toBeInViewport({ ratio: 1 });
  });
});
