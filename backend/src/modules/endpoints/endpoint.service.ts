
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";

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

  // Validate destination URL
  const validatedUrl = await validateWebhookUrl(input.url);

  // Generate and encrypt signing secret
  const signingSecret = generateSigningSecret();
  const encryptedSecret = encryptSecret(signingSecret);

  return prisma.$transaction(async (tx) => {
    // Recheck ownership and lock the project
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

      const total = await tx.endpoint.count({ where });

      return {
        endpoints,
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

    if (input.url !== undefined) {
      const existingEndpoint = await tx.endpoint.findFirst({
        where: {
          id: endpointId,
          projectId,
          deletedAt: null,
        },
        select: {
          url: true,
        },
      });

      if (!existingEndpoint) {
        throw new AppError(
          404,
          "Endpoint not found",
          "ENDPOINT_NOT_FOUND"
        );
      }

      if (existingEndpoint.url !== validatedUrl) {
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

