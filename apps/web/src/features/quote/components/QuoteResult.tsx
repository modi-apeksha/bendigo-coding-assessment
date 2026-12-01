import type { ReactElement } from 'react';
import type { QuoteRequest, QuoteResponse } from '@cq/contract';
import { formatCurrency, formatPercent } from '../../../shared/utils/format';
import { RISK_BAND_LABELS } from '../risk-bands';
import styles from './QuoteResult.module.css';

interface QuoteResultProps {
  quote: QuoteResponse;
  /** The details this quote was generated for, so it can't be mistaken for the current form. */
  request: QuoteRequest;
}

export const QuoteResult = ({ quote, request }: QuoteResultProps): ReactElement => (
  <section
    className={styles.result}
    aria-labelledby="quote-result-title"
    data-testid="quote-result"
  >
    <h2 id="quote-result-title" className={styles.title}>
      Commission quote
    </h2>
    <p className={styles.summary}>
      For a {formatCurrency(request.loanAmount)} loan over {request.loanTermInMonths} months,{' '}
      {RISK_BAND_LABELS[request.riskBand].toLowerCase()} risk.
    </p>
    <dl className={styles.details}>
      <div className={styles.row}>
        <dt>Total commission</dt>
        <dd className={styles.total} data-testid="quote-total-commission">
          {formatCurrency(quote.totalCommission)}
        </dd>
      </div>
      <div className={styles.row}>
        <dt>Commission rate</dt>
        <dd data-testid="quote-commission-rate">{formatPercent(quote.commissionRate)}</dd>
      </div>
      <div className={styles.row}>
        <dt>Quote ID</dt>
        <dd className={styles.quoteId} data-testid="quote-id">
          {quote.quoteId}
        </dd>
      </div>
    </dl>
  </section>
);
