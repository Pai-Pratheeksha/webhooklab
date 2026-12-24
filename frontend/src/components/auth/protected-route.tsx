import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { ServerOff } from "lucide-react";

import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { AuthLoading } from "./auth-loading";

export function ProtectedRoute() {
  const location = useLocation();

  const {
    isAuthenticated,
    isLoading,
    initializationError,
    restoreSession,
  } = useAuth();

  if (isLoading) {
    return <AuthLoading />;
  }

  if (initializationError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <ServerOff className="size-10 text-muted-foreground" />

        <h1 className="text-xl font-semibold">
          Unable to restore session
        </h1>

        <p className="max-w-md text-sm text-muted-foreground">
          {initializationError}
        </p>

        <Button
          onClick={() => void restoreSession()}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}