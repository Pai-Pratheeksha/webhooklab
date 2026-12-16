import { z } from "zod";

export const registerSchema = z.strictObject({
  name: z.string().trim().min(2).max(100),

  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),

  password: z.string().min(12).max(128),
});

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),

  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;