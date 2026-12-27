
import { z } from "zod";

const API_KEY_PATTERN =
  /^whl_[a-f0-9]{8}_[a-f0-9]{64}$/;

const EVENT_TYPE_PATTERN =
  /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/;

const IDEMPOTENCY_KEY_PATTERN =
  /^[\x21-\x7E]+$/;

export const eventPayloadSchema = z.record(
  z.string(),
  z.json()
);

export function parseEventPayload(value: string) {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Payload must contain valid JSON");
  }

  const result = eventPayloadSchema.safeParse(parsed);

  if (!result.success) {
    throw new Error(
      "Payload must be a valid JSON object"
    );
  }

  return result.data;
}

export const publishEventFormSchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(1, "API key is required")
    .regex(
      API_KEY_PATTERN,
      "Invalid API key format"
    ),

  type: z
    .string()
    .trim()
    .min(1, "Event type is required")
    .max(150, "Event type cannot exceed 150 characters")
    .regex(
      EVENT_TYPE_PATTERN,
      "Invalid event type format"
    ),

  idempotencyKey: z
    .string()
    .max(
      255,
      "Idempotency key cannot exceed 255 characters"
    )
    .refine(
      (value) =>
        value === "" ||
        IDEMPOTENCY_KEY_PATTERN.test(value),
      {
        message:
          "Idempotency key must contain visible ASCII characters without spaces",
      }
    ),

  payload: z
    .string()
    .min(1, "JSON payload is required")
    .superRefine((value, ctx) => {
      if (!value) {
        return;
      }

      try {
        parseEventPayload(value);
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          message:
            error instanceof Error
              ? error.message
              : "Invalid JSON payload",
        });
      }
    }),
});

export type PublishEventFormValues = z.infer<
  typeof publishEventFormSchema
>;

export const DEFAULT_EVENT_PAYLOAD = JSON.stringify(
  {
    orderId: "ORD-1001",
    customerId: "CUS-101",
    amount: 1499,
    currency: "INR",
    status: "created",
  },
  null,
  2
);
