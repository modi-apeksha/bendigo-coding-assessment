import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import type { QuoteRequest, QuoteResponse } from '@cq/contract';
import { createQuote } from '../api/quote-api';
import type { ApiError } from '../api/api-error';

/**
 * Generating a quote is a mutation: it's triggered by the user and isn't cached.
 * Retries happen in the BFF (with an idempotency key), so the UI doesn't retry on its own;
 * the user decides with the "Try again" button.
 */
export const useCreateQuote = (): UseMutationResult<QuoteResponse, ApiError, QuoteRequest> =>
  useMutation<QuoteResponse, ApiError, QuoteRequest>({
    mutationFn: (request) => createQuote(request),
    retry: false,
  });
