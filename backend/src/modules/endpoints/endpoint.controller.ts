
import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";

import {
  createEndpointSchema,
  updateEndpointSchema,
  listEndpointsSchema,
  projectIdSchema,
  endpointIdSchema,
} from "./endpoint.schema.js";

import {
  createProjectEndpoint,
  listProjectEndpoints,
  getProjectEndpoint,
  updateProjectEndpoint,
  deleteProjectEndpoint,
} from "./endpoint.service.js";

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

export async function createEndpoint(
  req: Request,
  res: Response
) {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(
    req.params.projectId
  );
  const input = createEndpointSchema.parse(req.body);

  const endpoint = await createProjectEndpoint(
    userId,
    projectId,
    input
  );

  res.setHeader("Cache-Control", "no-store");

  res.status(201).json({
    success: true,
    data: { endpoint },
  });
}

export async function listEndpoints(
  req: Request,
  res: Response
) {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(
    req.params.projectId
  );
  const input = listEndpointsSchema.parse(req.query);

  const result = await listProjectEndpoints(
    userId,
    projectId,
    input
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getEndpoint(
  req: Request,
  res: Response
) {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(
    req.params.projectId
  );
  const endpointId = endpointIdSchema.parse(
    req.params.endpointId
  );

  const endpoint = await getProjectEndpoint(
    userId,
    projectId,
    endpointId
  );

  res.status(200).json({
    success: true,
    data: { endpoint },
  });
}

export async function updateEndpoint(
  req: Request,
  res: Response
) {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(
    req.params.projectId
  );
  const endpointId = endpointIdSchema.parse(
    req.params.endpointId
  );
  const input = updateEndpointSchema.parse(req.body);

  const endpoint = await updateProjectEndpoint(
    userId,
    projectId,
    endpointId,
    input
  );

  res.status(200).json({
    success: true,
    data: { endpoint },
  });
}

export async function deleteEndpoint(
  req: Request,
  res: Response
) {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(
    req.params.projectId
  );
  const endpointId = endpointIdSchema.parse(
    req.params.endpointId
  );

  await deleteProjectEndpoint(
    userId,
    projectId,
    endpointId
  );

  res.status(204).send();
}
