/**
 * React Query client configuration
 * - staleTime: 5 minutes (data considered fresh)
 * - gcTime: 30 minutes (cache garbage collection)
 * - retry: 2 attempts for failed queries
 */
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
