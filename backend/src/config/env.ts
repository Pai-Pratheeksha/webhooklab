import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  HOST: z
    .enum(["127.0.0.1", "0.0.0.0"])
    .default("127.0.0.1"),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(4000),

  LOG_LEVEL: z
    .enum([
      "fatal",
      "error",
      "warn",
      "info",
      "debug",
      "trace",
      "silent",
    ])
    .default("info"),

  CORS_ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://127.0.0.1:5173")
    .transform((value) =>
      [...new Set(
        value.split(",").map((origin) => origin.trim())
          .filter(Boolean)
      )]
    )
    .refine(
      (origins) =>
        origins.length > 0 &&
        origins.every((origin) => {
          try {
            const url = new URL(origin);

            return (
              ["http:", "https:"].includes(url.protocol) &&
              url.origin === origin
            );
          } catch {
            return false;
          }
        }),
      "CORS_ALLOWED_ORIGINS must contain valid HTTP or HTTPS origins"
    ),

  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
  }),

  DATABASE_POOL_MAX: z.coerce
    .number()
    .int()
    .min(2)
    .max(100)
    .default(10),

  DATABASE_CONNECTION_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(30000)
    .default(3000),

  DATABASE_QUERY_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(3000),

  REDIS_URL: z.url({
    protocol: /^rediss?$/,
  }),

  JWT_SECRET: z.string().regex(
    /^[a-fA-F0-9]{128}$/
  ),

  JWT_EXPIRES_IN_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(3600)
    .default(900),

  AUTH_SESSION_EXPIRES_IN_SECONDS: z.coerce
  .number()
  .int()
  .min(3600)
  .max(604800)
  .default(86400),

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