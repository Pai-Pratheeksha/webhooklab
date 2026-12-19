
import { config } from "dotenv";
import { resolve } from "node:path";
import { afterAll } from "vitest";

const result = config({
  path: resolve(process.cwd(), ".env.test"),
  override: true,
});

if (result.error || !result.parsed) {
  throw new Error("Unable to load .env.test");
}

const requiredKeys = [
  "NODE_ENV",
  "DATABASE_URL",
  "REDIS_URL",
  "JWT_SECRET",
  "WEBHOOK_ENCRYPTION_KEY",
];

for (const key of requiredKeys) {
  if (!result.parsed[key]) {
    throw new Error(`Missing test configuration: ${key}`);
  }
}

if (process.env.NODE_ENV !== "test") {
  throw new Error("Tests require NODE_ENV=test");
}

const databaseUrl = new URL(process.env.DATABASE_URL!);
const redisUrl = new URL(process.env.REDIS_URL!);

if (
  databaseUrl.protocol !== "postgresql:" ||
  databaseUrl.hostname !== "127.0.0.1" ||
  databaseUrl.port !== "5433" ||
  databaseUrl.pathname !== "/webhooklab_test"
) {
  throw new Error("Unsafe test database configuration");
}

if (
  redisUrl.protocol !== "redis:" ||
  redisUrl.hostname !== "127.0.0.1" ||
  redisUrl.port !== "6379" ||
  redisUrl.pathname !== "/1"
) {
  throw new Error("Unsafe test Redis configuration");
}

// Import connections only after validating the environment
const { prisma } = await import("../../src/config/prisma.js");
const { db } = await import("../../src/config/database.js");
const { redis } = await import("../../src/config/redis.js");

afterAll(async () => {
  redis.disconnect();
  await prisma.$disconnect();
  await db.end();
});
