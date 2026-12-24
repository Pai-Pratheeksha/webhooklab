import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  register,
  login,
  refresh,
  logout,
  getMe,
} from "./auth.controller.js";

import {
  authenticate,
} from "../../middleware/auth.middleware.js";

import {
  protectAuthCookie,
} from "../../middleware/csrf.middleware.js";

const router = Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message:
        "Too many registration requests. Try again later.",
    },
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message:
        "Too many login attempts. Try again later.",
    },
  },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message:
        "Too many refresh attempts. Try again later.",
    },
  },
});

router.post(
  "/register",
  protectAuthCookie,
  registerLimiter,
  register
);

router.post(
  "/login",
  protectAuthCookie,
  loginLimiter,
  login
);

router.post(
  "/refresh",
  protectAuthCookie,
  refreshLimiter,
  refresh
);

router.post(
  "/logout",
  protectAuthCookie,
  logout
);

router.get("/me", authenticate, getMe);

export default router;