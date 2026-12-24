import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import axios from "axios";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import {
  getAccessToken,
  setAccessToken,
} from "@/lib/api";

import { withAuthLock } from "@/lib/auth-lock";

import {
  installAuthInterceptor,
} from "@/lib/auth-interceptor";

import {
  getApiErrorMessage,
} from "@/lib/api-error";

import { AuthContext } from "./auth-context";

import {
  login as loginRequest,
  register as registerRequest,
  logout as logoutRequest,
  refreshSession,
} from "./auth.api";

import {
  getAuthRevision,
  broadcastAuthMessage,
  subscribeToAuthMessages,
} from "./auth-channel";

import {
  getTokenExpiration,
  getTokenSessionId,
  isTokenExpired,
} from "./auth-session";

import type {
  AuthSession,
  User,
} from "./auth.types";

import type {
  LoginInput,
  RegisterInput,
} from "./auth.schema";

interface AuthProviderProps {
  children: ReactNode;
}

const REFRESH_BUFFER_MS = 60_000;
const REFRESH_RETRY_MS = 15_000;

function isInvalidSession(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 401
  );
}

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const queryClient = useQueryClient();

  const [user, setUser] = useState<User | null>(null);

  const [isLoading, setIsLoading] =
    useState(true);

  const [
    initializationError,
    setInitializationError,
  ] = useState<string | null>(null);

  const revisionRef = useRef<string | null>(null);

  const initializedRef = useRef(false);

  const renewalPromiseRef =
    useRef<Promise<string> | null>(null);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setInitializationError(null);

    queryClient.clear();
  }, [queryClient]);

  const establishSession = useCallback(
    (session: AuthSession) => {
      const nextSessionId =
        getTokenSessionId(session.accessToken);

      if (
        !nextSessionId ||
        isTokenExpired(session.accessToken)
      ) {
        throw new Error(
          "The server returned an invalid access token"
        );
      }

      const previousToken = getAccessToken();

      const previousSessionId = previousToken
        ? getTokenSessionId(previousToken)
        : null;

      if (previousSessionId !== nextSessionId) {
        queryClient.clear();
      }

      setAccessToken(session.accessToken);
      setUser(session.user);
      setInitializationError(null);
    },
    [queryClient]
  );

  const refreshLocked = useCallback(async () => {
    const currentRevision = getAuthRevision();

    if (revisionRef.current !== currentRevision) {
      clearSession();
    }

    revisionRef.current = currentRevision;

    try {
      const session = await refreshSession();

      establishSession(session);

      return session.accessToken;
    } catch (error) {
      if (isInvalidSession(error)) {
        clearSession();
      }

      throw error;
    }
  }, [clearSession, establishSession]);

  const renewSession = useCallback((): Promise<string> => {
    if (renewalPromiseRef.current) {
      return renewalPromiseRef.current;
    }

    const operation = withAuthLock(
      refreshLocked
    ).finally(() => {
      if (renewalPromiseRef.current === operation) {
        renewalPromiseRef.current = null;
      }
    });

    renewalPromiseRef.current = operation;

    return operation;
  }, [refreshLocked]);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);

    await withAuthLock(async () => {
      setInitializationError(null);

      try {
        await refreshLocked();
      } catch (error) {
        if (!isInvalidSession(error)) {
          setInitializationError(
            getApiErrorMessage(error)
          );
        }
      } finally {
        initializedRef.current = true;
        setIsLoading(false);
      }
    });
  }, [refreshLocked]);

  const login = useCallback(
    async (input: LoginInput) => {
      await withAuthLock(async () => {
        const session = await loginRequest(input);

        clearSession();
        establishSession(session);

        revisionRef.current =
          broadcastAuthMessage("SESSION_CHANGED");

        initializedRef.current = true;
        setIsLoading(false);
      });
    },
    [clearSession, establishSession]
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      await withAuthLock(async () => {
        const session = await registerRequest(input);

        clearSession();
        establishSession(session);

        revisionRef.current =
          broadcastAuthMessage("SESSION_CHANGED");

        initializedRef.current = true;
        setIsLoading(false);
      });
    },
    [clearSession, establishSession]
  );

  const logout = useCallback(async () => {
    const requestedRevision = revisionRef.current;

    await withAuthLock(async () => {
      if (requestedRevision !== getAuthRevision()) {
        clearSession();

        try {
          await refreshLocked();
        } catch (error) {
          if (!isInvalidSession(error)) {
            setInitializationError(
              getApiErrorMessage(error)
            );
          }
        }

        throw new Error(
          "The active session changed. Please try again."
        );
      }

      await logoutRequest();

      clearSession();

      revisionRef.current =
        broadcastAuthMessage("SIGNED_OUT");

      setIsLoading(false);

      toast.success("Signed out successfully");
    });
  }, [clearSession, refreshLocked]);

  const synchronizeSession = useCallback(async () => {
    await withAuthLock(async () => {
      const latestRevision = getAuthRevision();

      if (
        initializedRef.current &&
        revisionRef.current === latestRevision
      ) {
        return;
      }

      setIsLoading(true);
      clearSession();

      try {
        await refreshLocked();
      } catch (error) {
        if (!isInvalidSession(error)) {
          setInitializationError(
            getApiErrorMessage(error)
          );
        }
      } finally {
        initializedRef.current = true;
        setIsLoading(false);
      }
    });
  }, [clearSession, refreshLocked]);

  const invalidateSession = useCallback(() => {
    const invalidToken = getAccessToken();

    void withAuthLock(async () => {
      if (getAccessToken() !== invalidToken) {
        return;
      }

      if (revisionRef.current !== getAuthRevision()) {
        try {
          await refreshLocked();
        } catch (error) {
          if (!isInvalidSession(error)) {
            setInitializationError(
              getApiErrorMessage(error)
            );
          }
        }

        return;
      }

      clearSession();
      setIsLoading(false);
    });
  }, [clearSession, refreshLocked]);

  useEffect(() => {
    return installAuthInterceptor({
      renewSession,
      onSessionInvalid: invalidateSession,
    });
  }, [renewSession, invalidateSession]);

  useEffect(() => {
    return subscribeToAuthMessages(() => {
      void synchronizeSession();
    });
  }, [synchronizeSession]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void synchronizeSession();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [synchronizeSession]);

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;
    let timer: number | undefined;

    function scheduleRefresh(delay?: number) {
      if (!active) {
        return;
      }

      const token = getAccessToken();

      if (!token) {
        return;
      }

      const expiration = getTokenExpiration(token);

      if (expiration === null) {
        invalidateSession();
        return;
      }

      const wait =
        delay ??
        Math.max(
          1000,
          expiration - Date.now() - REFRESH_BUFFER_MS
        );

      timer = window.setTimeout(async () => {
        try {
          await renewSession();

          scheduleRefresh();
        } catch (error) {
          if (
            active &&
            getAccessToken() &&
            !isInvalidSession(error)
          ) {
            scheduleRefresh(REFRESH_RETRY_MS);
          }
        }
      }, wait);
    }

    scheduleRefresh();

    return () => {
      active = false;

      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [user, renewSession, invalidateSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        initializationError,
        login,
        register,
        logout,
        restoreSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}