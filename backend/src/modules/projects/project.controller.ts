import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";

import {
  createProjectSchema,
  updateProjectSchema,
  projectIdSchema,
  listProjectsSchema,
} from "./project.schema.js";

import {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
} from "./project.service.js";

import {
  getProjectStatistics,
} from "./project-statistics.service.js";

function requireUserId(req: Request): string {
  if (!req.userId) {
    throw new AppError(
      401,
      "Authentication required",
      "AUTH_REQUIRED"
    );
  }

  return req.userId;
}

export async function create(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const input = createProjectSchema.parse(req.body);

  const project = await createProject(userId, input);

  res.status(201).json({
    success: true,
    data: { project },
  });
}

export async function list(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const input = listProjectsSchema.parse(req.query);

  const result = await listProjects(userId, input);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getById(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(req.params.id);

  const project = await getProject(userId, projectId);

  res.status(200).json({
    success: true,
    data: { project },
  });
}

export async function getStatistics(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);

  const projectId = projectIdSchema.parse(
    req.params.projectId
  );

  const statistics = await getProjectStatistics(
    userId,
    projectId
  );

  res.setHeader("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    data: { statistics },
  });
}

export async function update(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(req.params.id);
  const input = updateProjectSchema.parse(req.body);

  const project = await updateProject(
    userId,
    projectId,
    input
  );

  res.status(200).json({
    success: true,
    data: { project },
  });
}

export async function remove(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(req.params.id);

  await deleteProject(userId, projectId);

  res.status(204).send();
}