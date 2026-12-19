import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
  }),

  REDIS_URL: z.url({
    protocol: /^rediss?$/,
  }),

  JWT_SECRET: z.string().regex(/^[a-fA-F0-9]{128}$/),

  JWT_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(3600)
    .default(900),

  WEBHOOK_ENCRYPTION_KEY: z.string().regex(
    /^[a-fA-F0-9]{64}$/,
    "WEBHOOK_ENCRYPTION_KEY must contain 64 hexadecimal characters"
  ),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error(
    "Invalid environment configuration:",
    result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }))
  );

  process.exit(1);
}

export const env = result.data;