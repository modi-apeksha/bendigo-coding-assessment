import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const booleanFromEnv = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const defaultSpecPath = fileURLToPath(
  new URL('../../../contracts/vendor-commission-quote.openapi.yaml', import.meta.url),
);

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4010),
  VENDOR_API_KEY: z
    .string({ error: 'VENDOR_API_KEY is required' })
    .min(16, { error: 'VENDOR_API_KEY must be at least 16 characters' }),
  FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.2),
  LATENCY_MAX_MS: z.coerce.number().int().min(0).default(800),
  TIMEOUT_DELAY_MS: z.coerce.number().int().min(0).default(10_000),
  MOCK_SCENARIOS_ENABLED: booleanFromEnv,
  OPENAPI_SPEC_PATH: z.string().default(defaultSpecPath),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type MockVendorConfig = z.infer<typeof envSchema>;

/** Reads and validates configuration. Fails fast at startup rather than on the first request. */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): MockVendorConfig => {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid mock vendor configuration:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
};
