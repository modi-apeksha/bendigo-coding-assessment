import type { ReactElement, ReactNode } from 'react';
import styles from './Field.module.css';

export interface ControlProps {
  id: string;
  className: string | undefined;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  /** Shown before the control, e.g. "$". */
  prefix?: string;
  /** Renders the input/select with the accessibility wiring already applied. */
  children: (control: ControlProps) => ReactNode;
}

/**
 * Label, hint, control and error message, wired together so screen readers announce the hint
 * and the error with the control.
 */
export const Field = ({ id, label, hint, error, prefix, children }: FieldProps): ReactElement => {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const control = children({
    id,
    className: styles.control,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
  });

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      {prefix ? (
        <div className={styles.prefixed}>
          <span className={styles.prefix} aria-hidden="true">
            {prefix}
          </span>
          {control}
        </div>
      ) : (
        control
      )}
      {/* Always rendered so the error line's space is reserved and the layout never shifts. */}
      <span id={`${id}-error`} className={styles.error}>
        {error}
      </span>
    </div>
  );
};
