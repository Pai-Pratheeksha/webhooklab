
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/app-error.js";

import type {
  CreateProjectInput,
  ListProjectsInput,
  UpdateProjectInput,
} from "./project.schema.js";

const projectSelect = {
  id: true,
  name: true,
  description: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function createProject(
  userId: string,
  input: CreateProjectInput
) {
  return prisma.project.create({
    data: {
      ownerId: userId,
      name: input.name,
      description: input.description,
    },
    select: projectSelect,
  });
}

export async function listProjects(
  userId: string,
  input: ListProjectsInput
) {
  const { page, limit, search } = input;

  const where: Prisma.ProjectWhereInput = {
    ownerId: userId,
    deletedAt: null,
  };

  if (search) {
    // Treat SQL pattern characters as literal search text.
    const escapedSearch = search.replace(
      /[\\%_]/g,
      "\\$&"
    );

    where.OR = [
      {
        name: {
          contains: escapedSearch,
          mode: "insensitive",
        },
      },
      {
        description: {
          contains: escapedSearch,
          mode: "insensitive",
        },
      },
    ];
  }

  const [projects, total] = await prisma.$transaction(
    [
      prisma.project.findMany({
        where,
        select: projectSelect,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.project.count({ where }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    projects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getProject(
  userId: string,
  projectId: string
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: userId,
      deletedAt: null,
    },
    select: projectSelect,
  });

  if (!project) {
    throw new AppError(
      404,
      "Project not found",
      "PROJECT_NOT_FOUND"
    );
  }

  return project;
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput
) {
  try {
    return await prisma.project.update({
      where: {
        id: projectId,
        ownerId: userId,
        deletedAt: null,
      },
      data: {
        name: input.name,
        description: input.description,
      },
      select: projectSelect,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new AppError(
        404,
        "Project not found",
        "PROJECT_NOT_FOUND"
      );
    }

    throw error;
  }
}

export async function deleteProject(
  userId: string,
  projectId: string
): Promise<void> {
  const result = await prisma.project.updateMany({
    where: {
      id: projectId,
      ownerId: userId,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  });

  if (result.count === 0) {
    throw new AppError(
      404,
      "Project not found",
      "PROJECT_NOT_FOUND"
    );
  }
}
