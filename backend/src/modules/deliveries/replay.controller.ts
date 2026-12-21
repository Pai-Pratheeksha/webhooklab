
import type { Request, Response } from "express";

import {
  replayDeliveryParamsSchema,
} from "./replay.schema.js";

import { replayDelivery } from "./replay.service.js";

export async function replayDeliveryController(
  req: Request,
  res: Response,
) {
  const { projectId, deliveryId } =
    replayDeliveryParamsSchema.parse(req.params);

  const result = await replayDelivery(
    req.userId!,
    projectId,
    deliveryId,
  );

  res.status(202).json({
    success: true,
    data: result,
  });
}
