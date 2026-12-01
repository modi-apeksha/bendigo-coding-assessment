import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Fails the test if the page has WCAG 2.1 AA violations that axe can detect. */
export const expectNoAccessibilityViolations = async (page: Page): Promise<void> => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    // Legacy mode scans in the page itself instead of opening an extra blank page (which showed
    // up as an empty video). It only skips cross-origin iframes, and this app has none.
    .setLegacyMode(true)
    .analyze();
  expect(results.violations).toEqual([]);
};
