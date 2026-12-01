import { z } from 'zod';

const booleanFromEnv = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    VENDOR_BASE_URL: z.url({ error: 'VENDOR_BASE_URL must be a valid URL' }),
    VENDOR_API_KEY: z
      .string({ error: 'VENDOR_API_KEY is required' })
      .min(16, { error: 'VENDOR_API_KEY must be at least 16 characters' }),
    VENDOR_TIMEOUT_MS: z.coerce.number().int().positive().default(2_000),
    VENDOR_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
    VENDOR_RETRY_BASE_MS: z.coerce.number().int().min(0).default(200),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
    ALLOW_MOCK_SCENARIOS: booleanFromEnv,
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.ALLOW_MOCK_SCENARIOS), {
    error: 'ALLOW_MOCK_SCENARIOS must not be enabled in production',
    path: ['ALLOW_MOCK_SCENARIOS'],
  });

export type BffConfig = z.infer<typeof envSchema>;

/**
 * Reads and validates configuration at startup. A missing secret or bad URL stops the app
 * immediately with a clear message, instead of failing on the first user request.
 */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): BffConfig => {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid BFF configuration:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
};
