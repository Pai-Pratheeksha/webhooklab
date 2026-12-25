
import { z } from "zod";

export const createProjectSchema = z.strictObject({
  name: z.string().trim().min(2).max(100),

  description: z.string().trim().max(500).optional(),
});

export const updateProjectSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(100).optional(),

    description: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" }
  );

export const projectIdSchema = z.uuid();

export const listProjectsSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(10),

  search: z.string().trim().max(100).optional(),
});

export type CreateProjectInput = z.infer<
  typeof createProjectSchema
>;

export type UpdateProjectInput = z.infer<
  typeof updateProjectSchema
>;

export type ListProjectsInput = z.infer<
  typeof listProjectsSchema
>;
