import type { ReactElement } from 'react';
import styles from './Spinner.module.css';

/** Decorative: the surrounding control announces the loading state. */
export const Spinner = (): ReactElement => <span className={styles.spinner} aria-hidden="true" />;
