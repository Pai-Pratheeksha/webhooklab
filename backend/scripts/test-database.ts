import { randomUUID } from "node:crypto";
import { prisma } from "../src/config/prisma.js";
import { db } from "../src/config/database.js";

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

      const project = await tx.project.create({
        data: {
          name: "Test Project",
          ownerId: user.id,
        },
      });

      const endpoint = await tx.endpoint.create({
        data: {
          projectId: project.id,
          name: "Test Endpoint",
          url: "https://example.com/webhook",
          encryptedSecret: "test-only",
          eventTypes: ["order.created"],
        },
      });

      const event = await tx.event.create({
        data: {
          projectId: project.id,
          type: "order.created",
          payload: { orderId: 123 },
          idempotencyKey: "test-event-123",
          requestHash: "a".repeat(64),
        },
      });

      const delivery = await tx.delivery.create({
        data: {
          projectId: project.id,
          eventId: event.id,
          endpointId: endpoint.id,
        },
      });

      await tx.outboxEntry.create({
        data: {
          deliveryId: delivery.id,
        },
      });

      console.log("PASS: User creation");
      console.log("PASS: Project creation");
      console.log("PASS: Endpoint creation");
      console.log("PASS: Event creation");
      console.log("PASS: Delivery creation");
      console.log("PASS: Outbox entry creation");

      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) {
      throw error;
    }

    console.log("PASS: Transaction rolled back");
  }
}

main()
  .catch((error) => {
    console.error("Database test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await db.end();
  });