import { randomUUID } from "node:crypto";
import { prisma } from "../src/config/prisma.js";
import { db } from "../src/config/database.js";

async function expectFailure(
  name: string,
  expectedCode: string,
  operation: () => Promise<unknown>
) {
  try {
    await operation();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === expectedCode
    ) {
      console.log(`PASS: ${name}`);
      return;
    }

    throw error;
  }

  throw new Error(`FAIL: ${name}`);
}

async function main() {
  const rollback = new Error("TEST_ROLLBACK");

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: "Test User",
          email: `${randomUUID()}@example.com`,
          passwordHash: "test-only",
        },
      });

      const projectA = await tx.project.create({
        data: {
          name: "Project A",
          ownerId: user.id,
        },
      });

      const projectB = await tx.project.create({
        data: {
          name: "Project B",
          ownerId: user.id,
        },
      });

      const endpoint = await tx.endpoint.create({
        data: {
          projectId: projectB.id,
          name: "Test Endpoint",
          url: "https://example.com/webhook",
          encryptedSecret: "test-only",
        },
      });

      const eventData = {
        projectId: projectA.id,
        type: "order.created",
        payload: { orderId: 123 },
        idempotencyKey: "test-key",
        requestHash: "a".repeat(64),
      };

      const event = await tx.event.create({
        data: eventData,
      });

      // Test 1: Duplicate idempotency key
      await tx.$executeRawUnsafe("SAVEPOINT test_duplicate");

      await expectFailure(
        "Duplicate event rejected",
        "P2002",
        () => tx.event.create({ data: eventData })
      );

      await tx.$executeRawUnsafe(
        "ROLLBACK TO SAVEPOINT test_duplicate"
      );

      // Test 2: Cross-project delivery
      await tx.$executeRawUnsafe("SAVEPOINT test_project");

      await expectFailure(
        "Cross-project delivery rejected",
        "P2003",
        () =>
          tx.delivery.create({
            data: {
              projectId: projectA.id,
              eventId: event.id,
              endpointId: endpoint.id,
            },
          })
      );

      await tx.$executeRawUnsafe(
        "ROLLBACK TO SAVEPOINT test_project"
      );

      // Create a valid endpoint
      const validEndpoint = await tx.endpoint.create({
        data: {
          projectId: projectA.id,
          name: "Valid Endpoint",
          url: "https://example.com/webhook",
          encryptedSecret: "test-only",
        },
      });

      // Test 3: Invalid attempt count
      await tx.$executeRawUnsafe("SAVEPOINT test_count");

      await expectFailure(
        "Negative attempt count rejected",
        "P2010",
        () => tx.$executeRaw`
          INSERT INTO "deliveries"
          (
            "id", "projectId", "eventId",
            "endpointId", "attemptCount", "updatedAt"
          )
          VALUES (
            ${randomUUID()}::uuid,
            ${projectA.id}::uuid,
            ${event.id}::uuid,
            ${validEndpoint.id}::uuid,
            -1,
            NOW()
          )
        `
      );

      await tx.$executeRawUnsafe(
        "ROLLBACK TO SAVEPOINT test_count"
      );

      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) {
      throw error;
    }

    console.log("PASS: All test data rolled back");
  }
}

main()
  .catch((error) => {
    console.error("Constraint test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await db.end();
  });