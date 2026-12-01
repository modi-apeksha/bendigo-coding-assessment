import { useEffect, useRef, type ReactElement } from 'react';
import { useCreateQuote } from '../hooks/use-create-quote';
import { QuoteError } from './QuoteError';
import { QuoteForm } from './QuoteForm';
import { QuoteResult } from './QuoteResult';
import styles from './QuotePage.module.css';

export const QuotePage = (): ReactElement => {
  const mutation = useCreateQuote();
  const { variables, data, error, isPending, isSuccess, isError } = mutation;
  const outcomeRef = useRef<HTMLDivElement>(null);

  const showError = isError && !error.fieldErrors;
  const hasOutcome = isSuccess || showError;

  // On a phone the outcome is below the form, so bring it into view. On a wide screen it's already
  // beside the form and 'nearest' doesn't move the page.
  useEffect(() => {
    if (data || error) outcomeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [data, error]);

  const retry = (): void => {
    if (variables) mutation.mutate(variables);
  };

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <h1 className={styles.heading}>Generate a commission quote</h1>
        <p className={styles.lead}>
          Enter the loan details to get a quote from the commission service.
        </p>
      </div>

      <div className={styles.layout}>
        <div className={styles.card}>
          <QuoteForm
            onSubmit={(request) => mutation.mutate(request)}
            isSubmitting={isPending}
            serverFieldErrors={error?.fieldErrors}
          />
        </div>

        <div ref={outcomeRef} className={styles.outcome}>
          {/* Announced politely when a quote arrives; errors announce themselves via role="alert". */}
          <div aria-live="polite">
            {isPending && <p className="visually-hidden">Generating quote…</p>}
            {isSuccess && variables && <QuoteResult quote={data} request={variables} />}
          </div>
          {/* Field-level problems are shown on the fields themselves; everything else gets a banner. */}
          {showError && <QuoteError error={error} onRetry={retry} />}
          {!hasOutcome && (
            <div className={styles.placeholder} data-testid="quote-placeholder">
              <p className={styles.placeholderTitle}>Your quote will appear here</p>
              <p>Enter the loan details and select Generate Quote.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
