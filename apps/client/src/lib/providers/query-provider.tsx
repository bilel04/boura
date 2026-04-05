'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';
import { ApiError } from '../api/api-client';

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Retry configuration
            retry: (failureCount, error) => {
              // Ne pas retry sur erreurs client (4xx)
              if (error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500) {
                return false;
              }
              // Retry jusqu'à 3 fois pour erreurs serveur (5xx)
              return failureCount < 3;
            },
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),

            // Refetch configuration
            refetchOnWindowFocus: false,
            refetchOnReconnect: true,

            // Stale time
            staleTime: 5 * 60 * 1000, // 5 minutes

            // Error handling global
            onError: (error) => {
              if (error instanceof ApiError) {
                console.error('Query error:', error.messages);
              }
            },
          },
          mutations: {
            // Retry pour mutations
            retry: false, // Pas de retry automatique pour mutations

            // Error handling global
            onError: (error) => {
              if (error instanceof ApiError) {
                console.error('Mutation error:', error.messages);
              }
            },
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  );
}