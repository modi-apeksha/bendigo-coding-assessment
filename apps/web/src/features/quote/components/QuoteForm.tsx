import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { LOAN_LIMITS, RISK_BANDS, quoteRequestSchema, type QuoteRequest } from '@cq/contract';
import { Button } from '../../../shared/components/Button';
import { Field } from '../../../shared/components/Field';
import { parseNumberInput } from '../../../shared/utils/format';
import { RISK_BAND_LABELS } from '../risk-bands';
import styles from './QuoteForm.module.css';

type FieldName = keyof QuoteRequest;

interface QuoteFormProps {
  onSubmit: (request: QuoteRequest) => void;
  isSubmitting: boolean;
  /** Field errors returned by the server, shown inline like client-side errors. */
  serverFieldErrors?: Partial<Record<string, string>> | undefined;
}

export const QuoteForm = ({
  onSubmit,
  isSubmitting,
  serverFieldErrors,
}: QuoteFormProps): ReactElement => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<QuoteRequest>({
    resolver: zodResolver(quoteRequestSchema),
    // Validate on submit, then re-check each field as it's corrected. Validating on blur made the
    // error text push the button down mid-click, so the first "Generate Quote" click was lost.
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  // The same schema runs on the server; if it still rejects something, show it on the field.
  useEffect(() => {
    if (!serverFieldErrors) return;
    for (const [field, message] of Object.entries(serverFieldErrors)) {
      if (message && field in quoteRequestSchema.shape) {
        setError(field as FieldName, { type: 'server', message }, { shouldFocus: true });
      }
    }
  }, [serverFieldErrors, setError]);

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Loan details"
      data-testid="quote-form"
    >
      <Field
        id="loanAmount"
        label="Loan amount"
        prefix="$"
        hint={`Between $${LOAN_LIMITS.minAmount.toLocaleString('en-AU')} and $${LOAN_LIMITS.maxAmount.toLocaleString('en-AU')}`}
        error={errors.loanAmount?.message}
      >
        {(control) => (
          <input
            {...control}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            data-testid="loan-amount-input"
            {...register('loanAmount', { setValueAs: parseNumberInput })}
          />
        )}
      </Field>

      <Field
        id="loanTermInMonths"
        label="Loan term (months)"
        hint={`Whole months, ${LOAN_LIMITS.minTermMonths} to ${LOAN_LIMITS.maxTermMonths}`}
        error={errors.loanTermInMonths?.message}
      >
        {(control) => (
          <input
            {...control}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            data-testid="loan-term-input"
            {...register('loanTermInMonths', { setValueAs: parseNumberInput })}
          />
        )}
      </Field>

      <Field id="riskBand" label="Risk band" error={errors.riskBand?.message}>
        {(control) => (
          <select
            {...control}
            defaultValue=""
            data-testid="risk-band-select"
            {...register('riskBand')}
          >
            <option value="" disabled>
              Select a risk band
            </option>
            {RISK_BANDS.map((band) => (
              <option key={band} value={band}>
                {RISK_BAND_LABELS[band]}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Button
        type="submit"
        isLoading={isSubmitting}
        loadingText="Generating quote…"
        fullWidth
        data-testid="generate-quote-button"
      >
        Generate Quote
      </Button>
    </form>
  );
};
