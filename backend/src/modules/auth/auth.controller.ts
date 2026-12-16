import type { Request, Response } from "express";
import { registerSchema, loginSchema } from "./auth.schema.js";
import { registerUser, loginUser, getCurrentUser, } from "./auth.service.js";
import { AppError } from "../../utils/app-error.js";

export async function register(
  req: Request,
  res: Response
): Promise<void> {
  const input = registerSchema.parse(req.body);

  const result = await registerUser(input);

  res.status(201).json({
    success: true,
    data: result,
  });
}

export async function login(
  req: Request,
  res: Response
): Promise<void> {
  const input = loginSchema.parse(req.body);

  const result = await loginUser(input);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getMe(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.userId) {
    throw new AppError(
      401,
      "Authentication required",
      "AUTH_REQUIRED"
    );
  }

  const user = await getCurrentUser(req.userId);

  res.status(200).json({
    success: true,
    data: {
      user,
    },
  });
}