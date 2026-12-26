
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

import type { Prisma } from "../../generated/prisma/client.js";

import {
  generateSigningSecret,
  encryptSecret,
} from "../../utils/encryption.js";

import {
  validateWebhookUrl,
} from "../../utils/webhook-url.js";

import type {
  CreateEndpointInput,
  UpdateEndpointInput,
  ListEndpointsInput,
} from "./endpoint.schema.js";

const endpointSelect = {
  id: true,
  projectId: true,
  name: true,
  url: true,
  eventTypes: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

function normalizeEventTypes(
  eventTypes: string[]
): string[] {
  return [...eventTypes].sort();
}

function haveSameEventTypes(
  first: string[],
  second: string[]
): boolean {
  if (first.length !== second.length) {
    return false;
  }

  const firstSorted = normalizeEventTypes(first);
  const secondSorted = normalizeEventTypes(second);

  return firstSorted.every(
    (type, index) => type === secondSorted[index]
  );
}

async function ensureUniqueEndpoint(
  tx: Prisma.TransactionClient,
  projectId: string,
  url: string,
  eventTypes: string[],
  excludedEndpointId?: string
): Promise<void> {
  const existingEndpoints = await tx.endpoint.findMany({
    where: {
      projectId,
      url,
      deletedAt: null,
      ...(excludedEndpointId
        ? {
            id: {
              not: excludedEndpointId,
            },
          }
        : {}),
    },
    select: {
      eventTypes: true,
    },
  });

  const duplicate = existingEndpoints.some(
    (endpoint) =>
      haveSameEventTypes(
        endpoint.eventTypes,
        eventTypes
      )
  );

  if (duplicate) {
    throw new AppError(
      409,
      "An endpoint with the same destination URL and event subscriptions already exists in this project",
      "DUPLICATE_ENDPOINT"
    );
  }
}

export async function createProjectEndpoint(
  userId: string,
  projectId: string,
  input: CreateEndpointInput
) {
  // Check ownership before performing DNS resolution
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: userId,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!project) {
    throw new AppError(
      404,
      "Project not found",
      "PROJECT_NOT_FOUND"
    );
  }

  const validatedUrl = await validateWebhookUrl(input.url);

  return prisma.$transaction(async (tx) => {
    // Serialize endpoint modifications within the project
    const projects = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "projects"
      WHERE id = ${projectId}::uuid
        AND "ownerId" = ${userId}::uuid
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;

    if (projects.length === 0) {
      throw new AppError(
        404,
        "Project not found",
        "PROJECT_NOT_FOUND"
      );
    }

    // Reject duplicate endpoint configurations
    await ensureUniqueEndpoint(
      tx,
      projectId,
      validatedUrl,
      input.eventTypes
    );

    // Generate secrets only after duplicate validation
    const signingSecret = generateSigningSecret();
    const encryptedSecret = encryptSecret(signingSecret);

    const endpoint = await tx.endpoint.create({
      data: {
        projectId,
        name: input.name,
        url: validatedUrl,
        encryptedSecret,
        eventTypes: input.eventTypes,
        isActive: input.isActive,
      },
      select: endpointSelect,
    });

    return {
      ...endpoint,
      signingSecret,
    };
  });
}

export async function listProjectEndpoints(
  userId: string,
  projectId: string,
  input: ListEndpointsInput
) {
  const { page, limit } = input;

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findFirst({
        where: {
          id: projectId,
          ownerId: userId,
          deletedAt: null,
        },
        select: { id: true },
      });

      if (!project) {
        throw new AppError(
          404,
          "Project not found",
          "PROJECT_NOT_FOUND"
        );
      }

      const where = {
        projectId,
        deletedAt: null,
      };

      const endpoints = await tx.endpoint.findMany({
        where,
        select: endpointSelect,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      });

      const statusCounts = await tx.endpoint.groupBy({
        by: ["isActive"],
        where,
        _count: {
          _all: true,
        },
      });

      const active =
        statusCounts.find(
          (group) => group.isActive
        )?._count._all ?? 0;

      const inactive =
        statusCounts.find(
          (group) => !group.isActive
        )?._count._all ?? 0;

      const total = active + inactive;

      return {
        endpoints,
        statistics: {
          total,
          active,
          inactive,
        },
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
    }
  );
}

export async function getProjectEndpoint(
  userId: string,
  projectId: string,
  endpointId: string
) {
  const endpoint = await prisma.endpoint.findFirst({
    where: {
      id: endpointId,
      projectId,
      deletedAt: null,
      project: {
        ownerId: userId,
        deletedAt: null,
      },
    },
    select: endpointSelect,
  });

  if (!endpoint) {
    throw new AppError(
      404,
      "Endpoint not found",
      "ENDPOINT_NOT_FOUND"
    );
  }

  return endpoint;
}

export async function updateProjectEndpoint(
  userId: string,
  projectId: string,
  endpointId: string,
  input: UpdateEndpointInput
) {
  // Verify access before performing DNS resolution
  await getProjectEndpoint(
    userId,
    projectId,
    endpointId
  );

  const validatedUrl =
    input.url !== undefined
      ? await validateWebhookUrl(input.url)
      : undefined;

  return prisma.$transaction(async (tx) => {
    const projects = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "projects"
      WHERE id = ${projectId}::uuid
        AND "ownerId" = ${userId}::uuid
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;

    if (projects.length === 0) {
      throw new AppError(
        404,
        "Project not found",
        "PROJECT_NOT_FOUND"
      );
    }

    // Read the latest endpoint state after acquiring the lock
    const existingEndpoint = await tx.endpoint.findFirst({
      where: {
        id: endpointId,
        projectId,
        deletedAt: null,
      },
      select: {
        url: true,
        eventTypes: true,
      },
    });

    if (!existingEndpoint) {
      throw new AppError(
        404,
        "Endpoint not found",
        "ENDPOINT_NOT_FOUND"
      );
    }

    const nextUrl =
      validatedUrl ?? existingEndpoint.url;

    const nextEventTypes =
      input.eventTypes ?? existingEndpoint.eventTypes;

    const urlChanged =
      nextUrl !== existingEndpoint.url;

    const eventTypesChanged =
      !haveSameEventTypes(
        nextEventTypes,
        existingEndpoint.eventTypes
      );

    // Preserve destination integrity for delivery history
    if (urlChanged) {
      const deliveryCount = await tx.delivery.count({
        where: {
          endpointId,
          projectId,
        },
      });

      if (deliveryCount > 0) {
        throw new AppError(
          409,
          "Create a new endpoint to change the destination of an endpoint with delivery history",
          "ENDPOINT_URL_CHANGE_NOT_ALLOWED"
        );
      }
    }

    // Check uniqueness only when the configuration changes
    if (urlChanged || eventTypesChanged) {
      await ensureUniqueEndpoint(
        tx,
        projectId,
        nextUrl,
        nextEventTypes,
        endpointId
      );
    }

    const result = await tx.endpoint.updateMany({
      where: {
        id: endpointId,
        projectId,
        deletedAt: null,
      },
      data: {
        name: input.name,
        url: validatedUrl,
        eventTypes: input.eventTypes,
        isActive: input.isActive,
      },
    });

    if (result.count === 0) {
      throw new AppError(
        404,
        "Endpoint not found",
        "ENDPOINT_NOT_FOUND"
      );
    }

    return tx.endpoint.findUniqueOrThrow({
      where: { id: endpointId },
      select: endpointSelect,
    });
  });
}

export async function deleteProjectEndpoint(
  userId: string,
  projectId: string,
  endpointId: string
) {
  await prisma.$transaction(async (tx) => {
    const projects = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "projects"
      WHERE id = ${projectId}::uuid
        AND "ownerId" = ${userId}::uuid
        AND "deletedAt" IS NULL
      FOR UPDATE
    `;

    if (projects.length === 0) {
      throw new AppError(
        404,
        "Project not found",
        "PROJECT_NOT_FOUND"
      );
    }

    const result = await tx.endpoint.updateMany({
      where: {
        id: endpointId,
        projectId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    if (result.count === 0) {
      throw new AppError(
        404,
        "Endpoint not found",
        "ENDPOINT_NOT_FOUND"
      );
    }
  });
}
