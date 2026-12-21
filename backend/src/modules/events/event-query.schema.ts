
import { z } from "zod";

export const eventProjectParamsSchema = z.object({
  projectId: z.uuid(),
});

export const eventParamsSchema = z.object({
  projectId: z.uuid(),
  eventId: z.uuid(),
});

export const listEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),

    type: z
      .string()
      .trim()
      .min(1)
      .max(150)
      .regex(/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/)
      .optional(),
  })
  .strict();

export type ListEventsQuery = z.infer<
  typeof listEventsQuerySchema
>;
