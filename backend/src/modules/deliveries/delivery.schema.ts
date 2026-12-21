
import { z } from "zod";

export const deliveryStatusSchema = z.enum([
  "PENDING",
  "PROCESSING",
  "SUCCEEDED",
  "RETRYING",
  "FAILED",
  "DEAD_LETTER",
  "CANCELLED",
]);

export const deliveryProjectParamsSchema = z.object({
  projectId: z.uuid(),
});

export const deliveryParamsSchema = z.object({
  projectId: z.uuid(),
  deliveryId: z.uuid(),
});

export const listDeliveriesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: deliveryStatusSchema.optional(),
    eventId: z.uuid().optional(),
    endpointId: z.uuid().optional(),
  })
  .strict();

export const listAttemptsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ListDeliveriesQuery = z.infer<
  typeof listDeliveriesQuerySchema
>;

export type ListAttemptsQuery = z.infer<
  typeof listAttemptsQuerySchema
>;
