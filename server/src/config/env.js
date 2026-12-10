import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
});

const authEnvSchema = z.object({
  JWT_SECRET: z.string().regex(/^[A-Za-z0-9_-]{43}$/).refine((value) => {
    const bytes = Buffer.from(value, 'base64url');
    return bytes.length === 32 && bytes.toString('base64url') === value;
  }),
  APP_ORIGIN: z.string().refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && value === url.origin;
  }),
  TRUST_PROXY: z.string().trim().optional(),
});

export function readEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map(({ path }) => path.join('.'));
    throw new Error(`Invalid environment configuration: ${fields.join(', ')}`);
  }

  return result.data;
}

export function readAuthEnv(mode, source = process.env) {
  const result = authEnvSchema.safeParse({
    ...source,
    APP_ORIGIN: source.APP_ORIGIN ?? (mode === 'production' ? undefined : 'http://localhost:5173'),
  });
  if (!result.success) {
    const fields = result.error.issues.map(({ path }) => path.join('.'));
    throw new Error(`Invalid authentication configuration: ${[...new Set(fields)].join(', ')}`);
  }
  const { JWT_SECRET, APP_ORIGIN, TRUST_PROXY } = result.data;
  if (mode === 'production' && !APP_ORIGIN.startsWith('https://')) {
    throw new Error('APP_ORIGIN must use HTTPS in production.');
  }

  return {
    secret: Buffer.from(JWT_SECRET, 'base64url'),
    origin: APP_ORIGIN,
    secure: APP_ORIGIN.startsWith('https://'),
    trustedProxies: TRUST_PROXY ? TRUST_PROXY.split(',').map((entry) => entry.trim()) : false,
  };
}
