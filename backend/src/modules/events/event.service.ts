
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";
import { generateRequestHash } from "../../utils/request-hash.js";
import type { IngestEventInput } from "./event.schema.js";

export async function ingestEvent(
  projectId: string,
  apiKeyId: string,
  input: IngestEventInput,
  idempotencyKey?: string
) {
  const requestHash = generateRequestHash(
    input.type,
    input.payload
  );

  return prisma.$transaction(async (tx) => {
    // 1. Lock the project to coordinate concurrent operations.
    const projects = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "projects"
      WHERE id = ${projectId}::uuid
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;

    if (projects.length === 0) {
      throw new AppError(
        401,
        "Invalid API key",
        "INVALID_API_KEY"
      );
    }

    // 2. Revalidate the API key inside the transaction.
    const apiKey = await tx.apiKey.findFirst({
      where: {
        id: apiKeyId,
        projectId,
        revokedAt: null,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
      select: { id: true },
    });

    if (!apiKey) {
      throw new AppError(
        401,
        "Invalid API key",
        "INVALID_API_KEY"
      );
    }

    // 3. Check for an existing idempotent request.
    if (idempotencyKey !== undefined) {
      const existingEvent = await tx.event.findUnique({
        where: {
          projectId_idempotencyKey: {
            projectId,
            idempotencyKey,
          },
        },
        include: {
          _count: {
            select: {
              deliveries: {
                where: { replayNumber: 0 },
              },
            },
          },
        },
      });

      if (existingEvent) {
        if (existingEvent.requestHash !== requestHash) {
          throw new AppError(
            409,
            "Idempotency key was already used with different content",
            "IDEMPOTENCY_CONFLICT"
          );
        }

        return {
          event: {
            id: existingEvent.id,
            type: existingEvent.type,
            createdAt: existingEvent.createdAt,
          },
          deliveryCount: existingEvent._count.deliveries,
          duplicate: true,
        };
      }
    }

    // 4. Find active endpoints subscribed to this event.
    const endpoints = await tx.endpoint.findMany({
      where: {
        projectId,
        isActive: true,
        deletedAt: null,
        OR: [
          { eventTypes: { isEmpty: true } },
          { eventTypes: { has: input.type } },
        ],
      },
      select: {
        id: true,
      },
    });

    // 5. Store the incoming event.
    const event = await tx.event.create({
      data: {
        projectId,
        type: input.type,
        payload: input.payload,
        idempotencyKey: idempotencyKey ?? null,
        requestHash,
      },
      select: {
        id: true,
        type: true,
        createdAt: true,
      },
    });

    // 6. Create deliveries and corresponding outbox entries.
    if (endpoints.length > 0) {
      const deliveries = await tx.delivery.createManyAndReturn({
        data: endpoints.map((endpoint) => ({
          projectId,
          eventId: event.id,
          endpointId: endpoint.id,
        })),
        select: {
          id: true,
        },
      });

      await tx.outboxEntry.createMany({
        data: deliveries.map((delivery) => ({
          deliveryId: delivery.id,
        })),
      });
    }

    return {
      event,
      deliveryCount: endpoints.length,
      duplicate: false,
    };
  });
}
