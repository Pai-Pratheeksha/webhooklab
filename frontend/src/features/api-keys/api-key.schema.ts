
import { z } from "zod";

export const apiKeyFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),

    expiration: z.enum([
      "never",
      "7-days",
      "30-days",
      "90-days",
      "custom",
    ]),

    customExpiration: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.expiration !== "custom") {
      return;
    }

    const expiration = new Date(
      values.customExpiration
    ).getTime();

    if (
      !Number.isFinite(expiration) ||
      expiration <= Date.now()
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["customExpiration"],
        message: "Select a valid future expiration date",
      });
    }
  });

export type ApiKeyFormValues = z.infer<
  typeof apiKeyFormSchema
>;

export function resolveApiKeyExpiration(
  values: ApiKeyFormValues
): string | undefined {
  switch (values.expiration) {
    case "never":
      return undefined;

    case "custom":
      return new Date(
        values.customExpiration
      ).toISOString();

    case "7-days":
      return expirationAfterDays(7);

    case "30-days":
      return expirationAfterDays(30);

    case "90-days":
      return expirationAfterDays(90);
  }
}

function expirationAfterDays(days: number): string {
  return new Date(
    Date.now() + days * 24 * 60 * 60 * 1000
  ).toISOString();
}
