import type { ReactElement } from 'react';
import { useCreateQuote } from '../hooks/use-create-quote';
import { QuoteError } from './QuoteError';
import { QuoteForm } from './QuoteForm';
import { QuoteResult } from './QuoteResult';
import styles from './QuotePage.module.css';

export const QuotePage = (): ReactElement => {
  const mutation = useCreateQuote();
  const { variables, data, error, isPending, isSuccess, isError } = mutation;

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

      <div className={styles.card}>
        <QuoteForm
          onSubmit={(request) => mutation.mutate(request)}
          isSubmitting={isPending}
          serverFieldErrors={error?.fieldErrors}
        />
      </div>

      {/* Announced politely when a quote arrives; errors announce themselves via role="alert". */}
      <div aria-live="polite" className={styles.outcome}>
        {isPending && <p className="visually-hidden">Generating quote…</p>}
        {isSuccess && variables && <QuoteResult quote={data} request={variables} />}
      </div>
      {/* Field-level problems are shown on the fields themselves; everything else gets a banner. */}
      {isError && !error.fieldErrors && <QuoteError error={error} onRetry={retry} />}
    </div>
  );
};
