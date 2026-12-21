
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

import type { Prisma } from "../../generated/prisma/client.js";

import type {
  ListDeliveriesQuery,
  ListAttemptsQuery,
} from "./delivery.schema.js";

const deliverySelect = {
  id: true,
  projectId: true,
  eventId: true,
  endpointId: true,
  status: true,
  replayNumber: true,
  attemptCount: true,
  maxAttempts: true,
  nextAttemptAt: true,
  deliveredAt: true,
  createdAt: true,
  updatedAt: true,

  event: {
    select: {
      id: true,
      type: true,
      createdAt: true,
    },
  },

  endpoint: {
    select: {
      id: true,
      name: true,
      isActive: true,
      deletedAt: true,
    },
  },
} satisfies Prisma.DeliverySelect;

const attemptSelect = {
  id: true,
  deliveryId: true,
  attemptNumber: true,
  status: true,
  statusCode: true,
  responseBody: true,
  errorMessage: true,
  durationMs: true,
  startedAt: true,
  completedAt: true,
} satisfies Prisma.DeliveryAttemptSelect;

async function ensureOwnedProject(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
) {
  const project = await tx.project.findFirst({
    where: {
      id: projectId,
      ownerId: userId,
      deletedAt: null,
    },
    select: {
      id: true,
    },
  });

  if (!project) {
    throw new AppError(
      404,
      "Project not found",
      "PROJECT_NOT_FOUND",
    );
  }
}

export async function listDeliveries(
  userId: string,
  projectId: string,
  query: ListDeliveriesQuery,
) {
  const { page, limit, status, eventId, endpointId } = query;

  return prisma.$transaction(
    async (tx) => {
      await ensureOwnedProject(tx, userId, projectId);

      const where: Prisma.DeliveryWhereInput = {
        projectId,
        ...(status !== undefined && { status }),
        ...(eventId !== undefined && { eventId }),
        ...(endpointId !== undefined && { endpointId }),
      };

      const [deliveries, total] = await Promise.all([
        tx.delivery.findMany({
          where,
          select: deliverySelect,
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),

        tx.delivery.count({ where }),
      ]);

      return {
        deliveries,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    },
    {
      isolationLevel: "RepeatableRead",
    },
  );
}

export async function getDelivery(
  userId: string,
  projectId: string,
  deliveryId: string,
) {
  const delivery = await prisma.delivery.findFirst({
    where: {
      id: deliveryId,
      projectId,
      project: {
        ownerId: userId,
        deletedAt: null,
      },
    },
    select: deliverySelect,
  });

  if (!delivery) {
    throw new AppError(
      404,
      "Delivery not found",
      "DELIVERY_NOT_FOUND",
    );
  }

  return delivery;
}

export async function listDeliveryAttempts(
  userId: string,
  projectId: string,
  deliveryId: string,
  query: ListAttemptsQuery,
) {
  const { page, limit } = query;

  return prisma.$transaction(
    async (tx) => {
      const delivery = await tx.delivery.findFirst({
        where: {
          id: deliveryId,
          projectId,
          project: {
            ownerId: userId,
            deletedAt: null,
          },
        },
        select: {
          id: true,
          status: true,
          attemptCount: true,
          maxAttempts: true,
        },
      });

      if (!delivery) {
        throw new AppError(
          404,
          "Delivery not found",
          "DELIVERY_NOT_FOUND",
        );
      }

      const where = { deliveryId };

      const [attempts, total] = await Promise.all([
        tx.deliveryAttempt.findMany({
          where,
          select: attemptSelect,
          orderBy: {
            attemptNumber: "asc",
          },
          skip: (page - 1) * limit,
          take: limit,
        }),

        tx.deliveryAttempt.count({ where }),
      ]);

      return {
        delivery,
        attempts,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    },
    {
      isolationLevel: "RepeatableRead",
    },
  );
}
