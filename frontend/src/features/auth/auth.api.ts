import {
  api,
  authApi,
  getAccessToken,
} from "@/lib/api";

import type {
  ApiResponse,
  AuthSession,
  CurrentUserResponse,
} from "./auth.types";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schema";

export async function login(
  input: LoginInput
): Promise<AuthSession> {
  const response =
    await authApi.post<ApiResponse<AuthSession>>(
      "/auth/login",
      {
        email: input.email,
        password: input.password,
      }
    );

  return response.data.data;
}

export async function register(
  input: RegisterInput
): Promise<AuthSession> {
  const response =
    await authApi.post<ApiResponse<AuthSession>>(
      "/auth/register",
      {
        name: input.name,
        email: input.email,
        password: input.password,
      }
    );

  return response.data.data;
}

export async function refreshSession(): Promise<AuthSession> {
  const response =
    await authApi.post<ApiResponse<AuthSession>>(
      "/auth/refresh"
    );

  return response.data.data;
}

export async function logout(): Promise<void> {
  const token = getAccessToken();

  await authApi.post(
    "/auth/logout",
    undefined,
    {
      headers: token
        ? {
            Authorization: `Bearer ${token}`,
          }
        : {},
    }
  );
}

export async function getCurrentUser(): Promise<CurrentUserResponse> {
  const response =
    await api.get<ApiResponse<CurrentUserResponse>>(
      "/auth/me"
    );

  return response.data.data;
}