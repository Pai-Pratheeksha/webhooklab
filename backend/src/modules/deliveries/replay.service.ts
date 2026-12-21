
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

import { replayableStatuses } from "./replay.schema.js";

export async function replayDelivery(
  userId: string,
  projectId: string,
  deliveryId: string,
) {
  return prisma.$transaction(async (tx) => {
    // Lock the project to serialize replay requests
    // and coordinate with endpoint modifications.
    const projects = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM projects
      WHERE id = ${projectId}::uuid
        AND "ownerId" = ${userId}::uuid
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;

    if (projects.length === 0) {
      throw new AppError(
        404,
        "Project not found",
        "PROJECT_NOT_FOUND",
      );
    }

    const original = await tx.delivery.findFirst({
      where: {
        id: deliveryId,
        projectId,
      },
      select: {
        id: true,
        eventId: true,
        endpointId: true,
        status: true,
        replayNumber: true,
        maxAttempts: true,

        endpoint: {
          select: {
            isActive: true,
            deletedAt: true,
          },
        },
      },
    });

    if (!original) {
      throw new AppError(
        404,
        "Delivery not found",
        "DELIVERY_NOT_FOUND",
      );
    }

    const isReplayable = replayableStatuses.some(
      (status) => status === original.status,
    );

    if (!isReplayable) {
      throw new AppError(
        409,
        "Only failed or dead-letter deliveries can be replayed",
        "DELIVERY_NOT_REPLAYABLE",
      );
    }

    if (
      !original.endpoint.isActive ||
      original.endpoint.deletedAt !== null
    ) {
      throw new AppError(
        409,
        "Cannot replay to an inactive or deleted endpoint",
        "ENDPOINT_NOT_ACTIVE",
      );
    }

    // Find the latest delivery in this replay chain.
    const latest = await tx.delivery.findFirst({
      where: {
        projectId,
        eventId: original.eventId,
        endpointId: original.endpointId,
      },
      orderBy: {
        replayNumber: "desc",
      },
      select: {
        id: true,
        status: true,
        replayNumber: true,
      },
    });

    if (!latest || latest.id !== original.id) {
      throw new AppError(
        409,
        "Only the latest delivery in a replay chain can be replayed",
        "DELIVERY_REPLAY_CONFLICT",
      );
    }

    const now = new Date();

    const delivery = await tx.delivery.create({
      data: {
        projectId,
        eventId: original.eventId,
        endpointId: original.endpointId,
        status: "PENDING",
        replayNumber: original.replayNumber + 1,
        attemptCount: 0,
        maxAttempts: original.maxAttempts,
        nextAttemptAt: now,
      },
      select: {
        id: true,
        projectId: true,
        eventId: true,
        endpointId: true,
        status: true,
        replayNumber: true,
        attemptCount: true,
        maxAttempts: true,
        nextAttemptAt: true,
        createdAt: true,
      },
    });

    await tx.outboxEntry.create({
      data: {
        deliveryId: delivery.id,
        status: "PENDING",
        dispatchNumber: 1,
        availableAt: now,
      },
    });

    return {
      originalDeliveryId: original.id,
      delivery,
    };
  });
}
