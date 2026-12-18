import { z } from "zod";

export const createApiKeySchema = z.strictObject({
  name: z.string().trim().min(2).max(100),

  expiresAt: z.iso
    .datetime({ offset: true })
    .refine(
      (value) => new Date(value).getTime() > Date.now(),
      {
        message: "Expiration must be in the future",
      }
    )
    .transform((value) => new Date(value))
    .optional(),
});

export const projectIdSchema = z.uuid();

export const apiKeyIdSchema = z.uuid();

export const listApiKeysSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateApiKeyInput = z.infer<
  typeof createApiKeySchema
>;

export type ListApiKeysInput = z.infer<
  typeof listApiKeysSchema
>;