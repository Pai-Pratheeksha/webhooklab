import {
  Navigate,
  Outlet,
} from "react-router-dom";

import { useAuth } from "@/hooks/use-auth";
import { AuthLoading } from "./auth-loading";

export function GuestRoute() {
  const {
    isAuthenticated,
    isLoading,
  } = useAuth();

  if (isLoading) {
    return <AuthLoading />;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}