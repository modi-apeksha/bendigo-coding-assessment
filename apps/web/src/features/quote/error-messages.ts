import type { ApiError } from './api/api-error';

export interface ErrorDisplay {
  title: string;
  description: string;
  /** Whether trying again might help. */
  canRetry: boolean;
}

const MESSAGES: Record<ApiError['code'], ErrorDisplay> = {
  VALIDATION_ERROR: {
    title: 'Check the loan details',
    description: 'Some details need fixing. See the messages next to each field.',
    canRetry: false,
  },
  QUOTE_SERVICE_ERROR: {
    title: "We couldn't generate a quote",
    description: 'The quote service is having problems right now. Please try again.',
    canRetry: true,
  },
  QUOTE_SERVICE_TIMEOUT: {
    title: 'The quote is taking too long',
    description: "The quote service didn't respond in time. Please try again.",
    canRetry: true,
  },
  RATE_LIMITED: {
    title: 'Too many requests',
    description: 'Please wait a moment, then try again.',
    canRetry: true,
  },
  NETWORK_ERROR: {
    title: "Can't connect",
    description: 'Check your connection, then try again.',
    canRetry: true,
  },
  NOT_FOUND: {
    title: 'Something went wrong',
    description:
      'Please try again. If it keeps happening, contact support with the reference below.',
    canRetry: true,
  },
  UNEXPECTED_RESPONSE: {
    title: 'Something went wrong',
    description:
      'Please try again. If it keeps happening, contact support with the reference below.',
    canRetry: true,
  },
  INTERNAL_ERROR: {
    title: 'Something went wrong on our side',
    description:
      'Please try again later. If it keeps happening, contact support with the reference below.',
    canRetry: true,
  },
};

/** One place that decides what staff see for each failure. Server text is never shown as is. */
export const toErrorDisplay = (error: ApiError): ErrorDisplay => MESSAGES[error.code];
