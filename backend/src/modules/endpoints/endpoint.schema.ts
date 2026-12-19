
import { z } from "zod";

const eventTypeSchema = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(
    /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/,
    "Invalid event type format"
  );

const eventTypesSchema = z
  .array(eventTypeSchema)
  .max(50)
  .refine(
    (types) => new Set(types).size === types.length,
    "Duplicate event types are not allowed"
  );

export const createEndpointSchema = z.strictObject({
  name: z.string().trim().min(2).max(100),
  url: z.string().trim().min(1).max(2048),
  eventTypes: eventTypesSchema.default([]),
  isActive: z.boolean().default(true),
});

export const updateEndpointSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    url: z.string().trim().min(1).max(2048).optional(),
    eventTypes: eventTypesSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
  );

export const projectIdSchema = z.uuid();

export const endpointIdSchema = z.uuid();

export const listEndpointsSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateEndpointInput = z.infer<
  typeof createEndpointSchema
>;

export type UpdateEndpointInput = z.infer<
  typeof updateEndpointSchema
>;

export type ListEndpointsInput = z.infer<
  typeof listEndpointsSchema
>;
