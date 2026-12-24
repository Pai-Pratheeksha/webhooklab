
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { prisma } from "../src/config/prisma.js";
import { db } from "../src/config/database.js";
import { AppError } from "../src/utils/app-error.js";

import {
  generateApiKey,
  hashApiKey,
  isValidApiKeyFormat,
} from "../src/utils/api-key.js";

import {
  createProjectApiKey,
  listProjectApiKeys,
  revokeProjectApiKey,
  authenticateApiKey,
} from "../src/modules/api-keys/api-key.service.js";

const userIds: string[] = [];
const projectIds: string[] = [];

let passed = 0;

async function test(
  name: string,
  fn: () => void | Promise<void>
) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

async function expectError(
  fn: () => Promise<unknown>,
  statusCode: number,
  code: string
) {
  await assert.rejects(
    fn,
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === statusCode &&
      error.code === code
  );
}

async function main() {
  const suffix = randomUUID();

  // Create isolated test users
  const userA = await prisma.user.create({
    data: {
      name: "API Test User A",
      email: `api-a-${suffix}@example.com`,
      passwordHash: "test-only",
    },
  });

  userIds.push(userA.id);

  const userB = await prisma.user.create({
    data: {
      name: "API Test User B",
      email: `api-b-${suffix}@example.com`,
      passwordHash: "test-only",
    },
  });

  userIds.push(userB.id);

  // Create isolated test projects
  const projectA = await prisma.project.create({
    data: {
      name: "API Test Project A",
      ownerId: userA.id,
    },
  });

  projectIds.push(projectA.id);

  const projectB = await prisma.project.create({
    data: {
      name: "API Test Project B",
      ownerId: userB.id,
    },
  });

  projectIds.push(projectB.id);

  const pagination = { page: 1, limit: 10 };

  // 1. Key generation
  await test("API key generation and format", () => {
    const key = generateApiKey();

    assert.ok(isValidApiKeyFormat(key.apiKey));
    assert.equal(key.keyHash.length, 64);
    assert.ok(key.apiKey.startsWith(key.keyPrefix + "_"));
    assert.equal(hashApiKey(key.apiKey), key.keyHash);
  });

  // 2. Randomness
  await test("Generated API keys are unique", () => {
    const keys = Array.from(
      { length: 100 },
      () => generateApiKey().apiKey
    );

    assert.equal(new Set(keys).size, 100);
  });

  // 3. Create key
  const key = await createProjectApiKey(
    userA.id,
    projectA.id,
    { name: "Test API Key" }
  );

  await test("API key creation", () => {
    assert.ok(key.id);
    assert.ok(key.apiKey);
    assert.equal(key.projectId, projectA.id);
    assert.equal(key.revokedAt, null);
    assert.equal(key.expiresAt, null);
    assert.ok(!("keyHash" in key));
  });

  // 4. Verify secure database storage
  await test("Only API key hash is stored", async () => {
    const stored = await prisma.apiKey.findUniqueOrThrow({
      where: { id: key.id },
    });

    assert.equal(stored.keyHash, hashApiKey(key.apiKey));
    assert.notEqual(stored.keyHash, key.apiKey);
    assert.equal(stored.keyPrefix, key.keyPrefix);
  });

  // 5. List keys without exposing secrets
  await test("API key listing hides secrets", async () => {
    const result = await listProjectApiKeys(
      userA.id,
      projectA.id,
      pagination
    );

    assert.equal(result.keys.length, 1);
    assert.ok(!("apiKey" in result.keys[0]!));
    assert.ok(!("keyHash" in result.keys[0]!));
  });

  // 6. Valid authentication
  await test("Valid API key authentication", async () => {
    const result = await authenticateApiKey(key.apiKey);

    assert.equal(result.apiKeyId, key.id);
    assert.equal(result.projectId, projectA.id);
  });

  // 7. Invalid format
  await test("Malformed API key rejected", async () => {
    await expectError(
      () => authenticateApiKey("invalid-key"),
      401,
      "INVALID_API_KEY"
    );
  });

  // 8. Unknown key
  await test("Unknown API key rejected", async () => {
    await expectError(
      () => authenticateApiKey(generateApiKey().apiKey),
      401,
      "INVALID_API_KEY"
    );
  });

  // 9. Unauthorized creation
  await test("Cross-user key creation blocked", async () => {
    await expectError(
      () =>
        createProjectApiKey(userB.id, projectA.id, {
          name: "Unauthorized Key",
        }),
      404,
      "PROJECT_NOT_FOUND"
    );
  });

  // 10. Unauthorized listing
  await test("Cross-user key listing blocked", async () => {
    await expectError(
      () =>
        listProjectApiKeys(
          userB.id,
          projectA.id,
          pagination
        ),
      404,
      "PROJECT_NOT_FOUND"
    );
  });

  // 11. Unauthorized revocation
  await test("Cross-user revocation blocked", async () => {
    await expectError(
      () =>
        revokeProjectApiKey(
          userB.id,
          projectA.id,
          key.id
        ),
      404,
      "API_KEY_NOT_FOUND"
    );
  });

  // 12. Wrong project
  await test("Cross-project revocation blocked", async () => {
    await expectError(
      () =>
        revokeProjectApiKey(
          userB.id,
          projectB.id,
          key.id
        ),
      404,
      "API_KEY_NOT_FOUND"
    );
  });

  // 13. Expiration
  const expiringKey = await createProjectApiKey(
    userA.id,
    projectA.id,
    {
      name: "Expiring Key",
      expiresAt: new Date(Date.now() + 3600000),
    }
  );

  await test("Future expiration accepted", async () => {
    assert.ok(expiringKey.expiresAt);
    await authenticateApiKey(expiringKey.apiKey);
  });

  // 14. Pagination
  await test("API key pagination works", async () => {
    const result = await listProjectApiKeys(
      userA.id,
      projectA.id,
      { page: 1, limit: 1 }
    );

    assert.equal(result.keys.length, 1);
    assert.equal(result.pagination.total, 2);
    assert.equal(result.pagination.totalPages, 2);
  });

  // 15. Expired authentication
  await test("Expired API key rejected", async () => {
    await prisma.apiKey.update({
      where: { id: expiringKey.id },
      data: {
        expiresAt: new Date(Date.now() - 60000),
      },
    });

    await expectError(
      () => authenticateApiKey(expiringKey.apiKey),
      401,
      "INVALID_API_KEY"
    );
  });

  // 16. Revocation
  await test("Authorized API key revocation", async () => {
    await revokeProjectApiKey(
      userA.id,
      projectA.id,
      key.id
    );

    const stored = await prisma.apiKey.findUniqueOrThrow({
      where: { id: key.id },
    });

    assert.ok(stored.revokedAt);
  });

  // 17. Revoked authentication
  await test("Revoked API key rejected", async () => {
    await expectError(
      () => authenticateApiKey(key.apiKey),
      401,
      "INVALID_API_KEY"
    );
  });

  // 18. Repeated revocation
  await test("Repeated revocation rejected", async () => {
    await expectError(
      () =>
        revokeProjectApiKey(
          userA.id,
          projectA.id,
          key.id
        ),
      404,
      "API_KEY_NOT_FOUND"
    );
  });

  // 19. Deleted project authentication
  const deletionKey = await createProjectApiKey(
    userB.id,
    projectB.id,
    { name: "Deletion Test Key" }
  );

  await test("Deleted project API key rejected", async () => {
    await authenticateApiKey(deletionKey.apiKey);

    await prisma.project.update({
      where: { id: projectB.id },
      data: { deletedAt: new Date() },
    });

    await expectError(
      () => authenticateApiKey(deletionKey.apiKey),
      401,
      "INVALID_API_KEY"
    );
  });

  // 20. Deleted project creation
  await test("Deleted project key creation blocked", async () => {
    await expectError(
      () =>
        createProjectApiKey(userB.id, projectB.id, {
          name: "Blocked Key",
        }),
      404,
      "PROJECT_NOT_FOUND"
    );
  });

  // 21. Deleted project listing
  await test("Deleted project key listing blocked", async () => {
    await expectError(
      () =>
        listProjectApiKeys(
          userB.id,
          projectB.id,
          pagination
        ),
      404,
      "PROJECT_NOT_FOUND"
    );
  });

  console.log(`\nAll ${passed} API key tests passed.`);
}

async function run() {
  try {
    await main();
  } catch (error) {
    console.error("API key tests failed:", error);
    process.exitCode = 1;
  } finally {
    try {
      // Delete only records created by this test script
      await prisma.apiKey.deleteMany({
        where: { projectId: { in: projectIds } },
      });

      await prisma.project.deleteMany({
        where: { id: { in: projectIds } },
      });

      await prisma.authSession.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });

      console.log("Test data cleaned up successfully.");
    } finally {
      await prisma.$disconnect();
      await db.end();
    }
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
