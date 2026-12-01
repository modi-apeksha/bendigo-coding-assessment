/**
 * Creates apps/bff/.env and apps/mock-vendor/.env from their .env.example files, with one shared,
 * randomly generated VENDOR_API_KEY. Runs automatically before `npm run dev`.
 *
 * - Never overwrites an existing .env file.
 * - If only one .env exists, its key is reused so the two services still match.
 * - The key is generated on this machine and never committed (.env files are git-ignored).
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVICES = ['apps/mock-vendor', 'apps/bff'];
const KEY_LINE = /^VENDOR_API_KEY=(.*)$/m;

const envPath = (service) => path.join(root, service, '.env');
const readKey = (file) => KEY_LINE.exec(readFileSync(file, 'utf8'))?.[1]?.trim();

const existingKey = SERVICES.map(envPath)
  .filter((file) => existsSync(file))
  .map(readKey)
  .find((key) => key && key.length >= 16 && key !== 'replace-with-a-long-random-value');

const key = existingKey ?? randomBytes(32).toString('hex');

for (const service of SERVICES) {
  const target = envPath(service);
  if (existsSync(target)) continue;
  const example = readFileSync(path.join(root, service, '.env.example'), 'utf8');
  writeFileSync(target, example.replace(KEY_LINE, `VENDOR_API_KEY=${key}`), { mode: 0o600 });
  console.log(`Created ${service}/.env with a ${existingKey ? 'matching' : 'new random'} api-key`);
}
