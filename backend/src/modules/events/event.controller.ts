
import type { Request, Response } from "express";
import { AppError } from "../../utils/app-error.js";
import {
  ingestEventSchema,
  idempotencyKeySchema,
} from "./event.schema.js";
import { ingestEvent } from "./event.service.js";

export async function createEvent(
  req: Request,
  res: Response
): Promise<void> {
  const { projectId, apiKeyId } = req;

  if (!projectId || !apiKeyId) {
    throw new AppError(
      401,
      "API key authentication required",
      "API_KEY_REQUIRED"
    );
  }

  const input = ingestEventSchema.parse(req.body);

  const rawKey = req.headers["idempotency-key"];

  const idempotencyKey =
    rawKey === undefined
      ? undefined
      : idempotencyKeySchema.parse(rawKey);

  const result = await ingestEvent(
    projectId,
    apiKeyId,
    input,
    idempotencyKey
  );

  res.status(result.duplicate ? 200 : 202).json({
    success: true,
    data: result,
  });
}
