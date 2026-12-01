import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode, type ReactElement } from 'react';

export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      // Retries live in the BFF, which owns the idempotency key.
      mutations: { retry: false },
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });

export const AppProviders = ({ children }: { children: ReactNode }): ReactElement => {
  const [queryClient] = useState(createQueryClient);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
