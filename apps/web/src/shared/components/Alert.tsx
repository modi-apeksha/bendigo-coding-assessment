import type { ReactElement, ReactNode } from 'react';
import styles from './Alert.module.css';

interface AlertProps {
  title: string;
  children?: ReactNode;
  testId?: string;
}

/** Error banner. role="alert" makes screen readers announce it as soon as it appears. */
export const Alert = ({ title, children, testId }: AlertProps): ReactElement => (
  <div role="alert" className={styles.alert} data-testid={testId}>
    <h2 className={styles.title}>{title}</h2>
    {children}
  </div>
);
