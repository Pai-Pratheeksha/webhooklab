
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

import type { Prisma } from "../../generated/prisma/client.js";
import type { ListEventsQuery } from "./event-query.schema.js";

const eventListSelect = {
  id: true,
  projectId: true,
  type: true,
  createdAt: true,

  _count: {
    select: {
      deliveries: true,
    },
  },
} satisfies Prisma.EventSelect;

const eventDetailSelect = {
  ...eventListSelect,
  payload: true,
  idempotencyKey: true,
} satisfies Prisma.EventSelect;

export async function listEvents(
  userId: string,
  projectId: string,
  query: ListEventsQuery,
) {
  const { page, limit, type } = query;

  return prisma.$transaction(
    async (tx) => {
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

      const where: Prisma.EventWhereInput = {
        projectId,
        ...(type !== undefined && { type }),
      };

      const [events, total] = await Promise.all([
        tx.event.findMany({
          where,
          select: eventListSelect,
          orderBy: [
            { createdAt: "desc" },
            { id: "desc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),

        tx.event.count({ where }),
      ]);

      return {
        events,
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

export async function getEvent(
  userId: string,
  projectId: string,
  eventId: string,
) {
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      projectId,
      project: {
        ownerId: userId,
        deletedAt: null,
      },
    },
    select: eventDetailSelect,
  });

  if (!event) {
    throw new AppError(
      404,
      "Event not found",
      "EVENT_NOT_FOUND",
    );
  }

  return event;
}
