import type { ReactElement } from 'react';
import { QuotePage } from '../features/quote/components/QuotePage';
import { ErrorBoundary } from './ErrorBoundary';
import { AppProviders } from './providers';
import styles from './App.module.css';

export const App = (): ReactElement => (
  <AppProviders>
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        Skip to main content
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <span className={styles.product}>Lending Platform</span>
          <span className={styles.section}>Commission quotes</span>
        </div>
      </header>
      <main id="main" className={styles.main}>
        <ErrorBoundary>
          <QuotePage />
        </ErrorBoundary>
      </main>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          Quotes are indicative and calculated by the commission service.
        </div>
      </footer>
    </div>
  </AppProviders>
);
