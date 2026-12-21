
import type { Request, Response } from "express";

import {
  eventProjectParamsSchema,
  eventParamsSchema,
  listEventsQuerySchema,
} from "./event-query.schema.js";

import {
  listEvents,
  getEvent,
} from "./event-query.service.js";

export async function listEventsController(
  req: Request,
  res: Response,
) {
  const { projectId } =
    eventProjectParamsSchema.parse(req.params);

  const query = listEventsQuerySchema.parse(req.query);

  const result = await listEvents(
    req.userId!,
    projectId,
    query,
  );

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getEventController(
  req: Request,
  res: Response,
) {
  const { projectId, eventId } =
    eventParamsSchema.parse(req.params);

  const event = await getEvent(
    req.userId!,
    projectId,
    eventId,
  );

  res.status(200).json({
    success: true,
    data: { event },
  });
}
