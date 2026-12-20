
import { z } from "zod";

export const eventTypeSchema = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(
    /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/,
    "Invalid event type format"
  );

export const ingestEventSchema = z.strictObject({
  type: eventTypeSchema,
  payload: z.record(z.string(), z.json()),
});

export const idempotencyKeySchema = z
  .string()
  .min(1)
  .max(255)
  .regex(
    /^[\x21-\x7E]+$/,
    "Idempotency key must contain visible ASCII characters"
  );

export type IngestEventInput = z.infer<
  typeof ingestEventSchema
>;