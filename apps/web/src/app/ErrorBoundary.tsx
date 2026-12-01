import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Alert } from '../shared/components/Alert';
import { Button } from '../shared/components/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Catches unexpected render errors so staff see a recovery option instead of a blank screen.
 * (React still requires a class component for this.)
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // In production this would go to the error tracking service.
    console.error('Unexpected UI error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <Alert title="Something went wrong" testId="app-error">
          <p>The page hit an unexpected problem. Reload to try again.</p>
          <div>
            <Button variant="secondary" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        </Alert>
      );
    }
    return this.props.children;
  }
}
