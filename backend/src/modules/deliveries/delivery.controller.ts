
import type { Request, Response } from "express";

import {
  deliveryProjectParamsSchema,
  deliveryParamsSchema,
  listDeliveriesQuerySchema,
  listAttemptsQuerySchema,
} from "./delivery.schema.js";

import {
  listDeliveries,
  getDelivery,
  listDeliveryAttempts,
} from "./delivery-query.service.js";

export async function listDeliveriesController(
  req: Request,
  res: Response,
) {
  const { projectId } =
    deliveryProjectParamsSchema.parse(req.params);

  const query = listDeliveriesQuerySchema.parse(req.query);

  const result = await listDeliveries(
    req.userId!,
    projectId,
    query,
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getDeliveryController(
  req: Request,
  res: Response,
) {
  const { projectId, deliveryId } =
    deliveryParamsSchema.parse(req.params);

  const delivery = await getDelivery(
    req.userId!,
    projectId,
    deliveryId,
  );

  res.status(200).json({
    success: true,
    data: { delivery },
  });
}

export async function listDeliveryAttemptsController(
  req: Request,
  res: Response,
) {
  const { projectId, deliveryId } =
    deliveryParamsSchema.parse(req.params);

  const query = listAttemptsQuerySchema.parse(req.query);

  const result = await listDeliveryAttempts(
    req.userId!,
    projectId,
    deliveryId,
    query,
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}
