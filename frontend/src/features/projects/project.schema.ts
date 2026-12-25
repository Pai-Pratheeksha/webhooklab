
import { z } from "zod";

export const projectFormSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Project name must contain at least 2 characters")
    .max(100, "Project name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters"),
});

export type ProjectFormInput = z.infer<
  typeof projectFormSchema
>;
