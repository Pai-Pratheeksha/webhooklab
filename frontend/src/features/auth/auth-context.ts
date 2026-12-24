import { createContext } from "react";

import type { User } from "./auth.types";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schema";

export interface AuthContextValue {
  user: User | null;

  isAuthenticated: boolean;
  isLoading: boolean;

  initializationError: string | null;

  login: (input: LoginInput) => Promise<void>;

  register: (input: RegisterInput) => Promise<void>;

  logout: () => Promise<void>;

  restoreSession: () => Promise<void>;
}

export const AuthContext =
  createContext<AuthContextValue | undefined>(
    undefined
  );