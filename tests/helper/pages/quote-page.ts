import { expect, type Locator, type Page, type Request } from '@playwright/test';
import type { MockScenario } from '@cq/contract';

/** Page object: tests describe what a user does, not how the page is built. */
export class QuotePage {
  readonly amount: Locator;
  readonly term: Locator;
  readonly riskBand: Locator;
  readonly generateButton: Locator;
  readonly placeholder: Locator;
  readonly result: Locator;
  readonly totalCommission: Locator;
  readonly commissionRate: Locator;
  readonly quoteId: Locator;
  readonly error: Locator;
  readonly errorReference: Locator;
  readonly retryButton: Locator;

  constructor(private readonly page: Page) {
    this.amount = page.getByTestId('loan-amount-input');
    this.term = page.getByTestId('loan-term-input');
    this.riskBand = page.getByTestId('risk-band-select');
    this.generateButton = page.getByTestId('generate-quote-button');
    this.placeholder = page.getByTestId('quote-placeholder');
    this.result = page.getByTestId('quote-result');
    this.totalCommission = page.getByTestId('quote-total-commission');
    this.commissionRate = page.getByTestId('quote-commission-rate');
    this.quoteId = page.getByTestId('quote-id');
    this.error = page.getByTestId('quote-error');
    this.errorReference = page.getByTestId('quote-error-reference');
    this.retryButton = page.getByTestId('retry-button');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { level: 1 })).toBeVisible();
  }

  async fill({ amount = '350,000', term = '360', band = 'MEDIUM' } = {}): Promise<void> {
    await this.amount.fill(amount);
    await this.term.fill(term);
    await this.riskBand.selectOption(band);
  }

  /** Submits and returns the request the browser sent to the BFF. */
  async submit(): Promise<Request> {
    const request = this.page.waitForRequest('**/api/quotes');
    await this.generateButton.click();
    return request;
  }

  /** Forces a vendor outcome for every following quote request (non-production only). */
  async forceScenario(scenario: MockScenario): Promise<void> {
    await this.page.route('**/api/quotes', (route) =>
      route.continue({ headers: { ...route.request().headers(), 'x-mock-scenario': scenario } }),
    );
  }

  async clearScenario(): Promise<void> {
    await this.page.unroute('**/api/quotes');
  }
}
