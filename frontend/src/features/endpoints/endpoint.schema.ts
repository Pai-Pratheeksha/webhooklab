
import { z } from "zod";

export const eventTypeSchema = z
  .string()
  .trim()
  .min(1, "Event type cannot be empty")
  .max(150, "Event type cannot exceed 150 characters")
  .regex(
    /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/,
    "Invalid event type format"
  );

export const eventTypesSchema = z
  .array(eventTypeSchema)
  .max(50, "A maximum of 50 event types is allowed")
  .refine(
    (types) => new Set(types).size === types.length,
    "Duplicate event types are not allowed"
  );

export const endpointUrlSchema = z
  .string()
  .trim()
  .min(1, "Destination URL is required")
  .max(2048, "URL cannot exceed 2048 characters")
  .superRefine((value, ctx) => {
    let url: URL;

    try {
      url = new URL(value);
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid URL",
      });

      return;
    }

    if (url.protocol !== "https:") {
      ctx.addIssue({
        code: "custom",
        message: "Only HTTPS URLs are allowed",
      });
    }

    if (url.port && url.port !== "443") {
      ctx.addIssue({
        code: "custom",
        message: "Only HTTPS port 443 is allowed",
      });
    }

    if (url.username || url.password) {
      ctx.addIssue({
        code: "custom",
        message: "URLs must not contain credentials",
      });
    }

    if (value.includes("#")) {
      ctx.addIssue({
        code: "custom",
        message: "URL fragments are not allowed",
      });
    }
  });

export const endpointFormSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Endpoint name must contain at least 2 characters")
    .max(100, "Endpoint name cannot exceed 100 characters"),

  url: endpointUrlSchema,

  eventTypes: eventTypesSchema,

  isActive: z.boolean(),
});

export type EndpointFormValues = z.infer<
  typeof endpointFormSchema
>;
