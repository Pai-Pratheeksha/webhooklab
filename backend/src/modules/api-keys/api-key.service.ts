
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/app-error.js";
import {
  generateApiKey,
  hashApiKey,
  isValidApiKeyFormat,
} from "../../utils/api-key.js";

import type {
  CreateApiKeyInput,
  ListApiKeysInput,
} from "./api-key.schema.js";

const apiKeySelect = {
  id: true,
  projectId: true,
  name: true,
  keyPrefix: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
} as const;

export async function createProjectApiKey(
  userId: string,
  projectId: string,
  input: CreateApiKeyInput
) {
  return prisma.$transaction(async (tx) => {
    // Lock the active project during key creation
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

    if (
      input.expiresAt &&
      input.expiresAt.getTime() <= Date.now()
    ) {
      throw new AppError(
        400,
        "Expiration must be in the future",
        "INVALID_EXPIRATION"
      );
    }

    const { apiKey, keyPrefix, keyHash } = generateApiKey();

    const key = await tx.apiKey.create({
      data: {
        projectId,
        name: input.name,
        keyPrefix,
        keyHash,
        expiresAt: input.expiresAt,
      },
      select: apiKeySelect,
    });

    return {
      ...key,
      apiKey,
    };
  });
}

export async function listProjectApiKeys(
  userId: string,
  projectId: string,
  input: ListApiKeysInput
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

      // Use one timestamp for consistent status classification.
      const now = new Date();

      const where = { projectId };

      const keys = await tx.apiKey.findMany({
        where,
        select: apiKeySelect,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      });

      const active = await tx.apiKey.count({
        where: {
          projectId,
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: now } },
          ],
        },
      });

      const expired = await tx.apiKey.count({
        where: {
          projectId,
          revokedAt: null,
          expiresAt: {
            lte: now,
          },
        },
      });

      const revoked = await tx.apiKey.count({
        where: {
          projectId,
          revokedAt: {
            not: null,
          },
        },
      });

      const total = active + expired + revoked;

      return {
        keys,

        statistics: {
          total,
          active,
          expired,
          revoked,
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

export async function revokeProjectApiKey(
  userId: string,
  projectId: string,
  keyId: string
): Promise<void> {
  const result = await prisma.apiKey.updateMany({
    where: {
      id: keyId,
      projectId,
      revokedAt: null,
      project: {
        ownerId: userId,
        deletedAt: null,
      },
    },
    data: {
      revokedAt: new Date(),
    },
  });

  if (result.count === 0) {
    throw new AppError(
      404,
      "Active API key not found",
      "API_KEY_NOT_FOUND"
    );
  }
}

export async function authenticateApiKey(rawApiKey: string) {
  if (!isValidApiKeyFormat(rawApiKey)) {
    throw new AppError(
      401,
      "Invalid API key",
      "INVALID_API_KEY"
    );
  }

  const keyHash = hashApiKey(rawApiKey);
  const now = new Date();

  const key = await prisma.apiKey.findUnique({
    where: {
      keyHash,
      revokedAt: null,
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
      project: {
        deletedAt: null,
      },
    },
    select: {
      id: true,
      projectId: true,
    },
  });

  if (!key) {
    throw new AppError(
      401,
      "Invalid API key",
      "INVALID_API_KEY"
    );
  }

  return {
    apiKeyId: key.id,
    projectId: key.projectId,
  };
}
