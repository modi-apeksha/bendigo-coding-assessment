import type { ReactElement } from 'react';
import { Alert } from '../../../shared/components/Alert';
import { Button } from '../../../shared/components/Button';
import type { ApiError } from '../api/api-error';
import { toErrorDisplay } from '../error-messages';
import styles from './QuoteError.module.css';

interface QuoteErrorProps {
  error: ApiError;
  onRetry: () => void;
}

export const QuoteError = ({ error, onRetry }: QuoteErrorProps): ReactElement => {
  const display = toErrorDisplay(error);

  return (
    <Alert title={display.title} testId="quote-error">
      <p>{display.description}</p>
      {error.correlationId && (
        <p className={styles.reference}>
          Reference: <span data-testid="quote-error-reference">{error.correlationId}</span>
        </p>
      )}
      {display.canRetry && (
        <div>
          <Button variant="secondary" onClick={onRetry} data-testid="retry-button">
            Try again
          </Button>
        </div>
      )}
    </Alert>
  );
};
