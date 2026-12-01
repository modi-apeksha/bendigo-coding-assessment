import { z } from 'zod';

/**
 * Error codes the BFF returns to the web app. The UI maps each code to a message a staff member
 * can act on; it never shows raw server text.
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  QUOTE_SERVICE_ERROR: 'QUOTE_SERVICE_ERROR',
  QUOTE_SERVICE_TIMEOUT: 'QUOTE_SERVICE_TIMEOUT',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const errorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    correlationId: z.string().optional(),
    /** Field name → first validation message, only for VALIDATION_ERROR. */
    fieldErrors: z.record(z.string(), z.string()).optional(),
  }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;
