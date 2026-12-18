import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";

import {
  createApiKeySchema,
  listApiKeysSchema,
  projectIdSchema,
  apiKeyIdSchema,
} from "./api-key.schema.js";

import {
  createProjectApiKey,
  listProjectApiKeys,
  revokeProjectApiKey,
} from "./api-key.service.js";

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
  const projectId = projectIdSchema.parse(req.params.projectId);
  const input = createApiKeySchema.parse(req.body);

  const key = await createProjectApiKey(
    userId,
    projectId,
    input
  );

  res.setHeader("Cache-Control", "no-store");

  res.status(201).json({
    success: true,
    data: { key },
  });
}

export async function list(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(req.params.projectId);
  const input = listApiKeysSchema.parse(req.query);

  const result = await listProjectApiKeys(
    userId,
    projectId,
    input
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function revoke(
  req: Request,
  res: Response
): Promise<void> {
  const userId = requireUserId(req);
  const projectId = projectIdSchema.parse(req.params.projectId);
  const keyId = apiKeyIdSchema.parse(req.params.keyId);

  await revokeProjectApiKey(
    userId,
    projectId,
    keyId
  );

  res.status(204).send();
}