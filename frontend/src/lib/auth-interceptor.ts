import axios, {
  type InternalAxiosRequestConfig,
} from "axios";

import {
  api,
  getAccessToken,
} from "./api";

import {
  getTokenSessionId,
} from "@/features/auth/auth-session";

type RetryConfig = InternalAxiosRequestConfig & {
  _authRetried?: boolean;
};

interface AuthErrorResponse {
  error?: {
    code?: string;
  };
}

interface AuthInterceptorOptions {
  renewSession: () => Promise<string>;
  onSessionInvalid: () => void;
}

export function installAuthInterceptor({
  renewSession,
  onSessionInvalid,
}: AuthInterceptorOptions): () => void {
  const interceptor = api.interceptors.response.use(
    (response) => response,

    async (error: unknown) => {
      if (
        !axios.isAxiosError<AuthErrorResponse>(error)
      ) {
        throw error;
      }

      const config = error.config as
        | RetryConfig
        | undefined;

      if (
        error.response?.status !== 401 ||
        !config
      ) {
        throw error;
      }

      const code = error.response.data?.error?.code;
      const currentToken = getAccessToken();

      const authorization =
        config.headers.get("Authorization");

      if (
        !currentToken ||
        typeof authorization !== "string" ||
        !authorization.startsWith("Bearer ")
      ) {
        throw error;
      }

      const requestToken = authorization.slice(7);

      const requestSessionId =
        getTokenSessionId(requestToken);

      const currentSessionId =
        getTokenSessionId(currentToken);

      if (
        !requestSessionId ||
        requestSessionId !== currentSessionId
      ) {
        throw error;
      }

      if (
        code === "INVALID_SESSION" ||
        code === "INVALID_TOKEN"
      ) {
        if (requestToken === currentToken) {
          onSessionInvalid();
        }

        throw error;
      }

      if (
        code !== "TOKEN_EXPIRED" ||
        config._authRetried
      ) {
        throw error;
      }

      config._authRetried = true;

      const nextToken =
        requestToken !== currentToken
          ? currentToken
          : await renewSession();

      if (
        getAccessToken() !== nextToken ||
        getTokenSessionId(nextToken) !== requestSessionId
      ) {
        throw error;
      }

      config.headers.set(
        "Authorization",
        `Bearer ${nextToken}`
      );

      return api.request(config);
    }
  );

  return () => {
    api.interceptors.response.eject(interceptor);
  };
}