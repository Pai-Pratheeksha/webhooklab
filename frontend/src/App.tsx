import { lazy, Suspense } from "react";

import {
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AppLayout } from "@/components/layout/app-layout";
import { AuthLayout } from "@/components/layout/auth-layout";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { GuestRoute } from "@/components/auth/guest-route";
import { AuthLoading } from "@/components/auth/auth-loading";

const LoginPage = lazy(() =>
  import("@/pages/login-page").then((module) => ({
    default: module.LoginPage,
  }))
);

const RegisterPage = lazy(() =>
  import("@/pages/register-page").then((module) => ({
    default: module.RegisterPage,
  }))
);

const OverviewPage = lazy(() =>
  import("@/pages/overview-page").then((module) => ({
    default: module.OverviewPage,
  }))
);

const FeaturePage = lazy(() =>
  import("@/pages/feature-page").then((module) => ({
    default: module.FeaturePage,
  }))
);

export default function App() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route element={<AuthLayout />}>
            <Route
              path="/login"
              element={<LoginPage />}
            />

            <Route
              path="/register"
              element={<RegisterPage />}
            />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />

            <Route
              path="projects"
              element={
                <FeaturePage
                  title="Projects"
                  description="Create and manage your webhook projects."
                />
              }
            />

            <Route
              path="endpoints"
              element={
                <FeaturePage
                  title="Endpoints"
                  description="Configure and manage webhook destinations."
                />
              }
            />

            <Route
              path="api-keys"
              element={
                <FeaturePage
                  title="API Keys"
                  description="Manage credentials for secure event publishing."
                />
              }
            />

            <Route
              path="events"
              element={
                <FeaturePage
                  title="Events"
                  description="Publish and inspect incoming events."
                />
              }
            />

            <Route
              path="deliveries"
              element={
                <FeaturePage
                  title="Deliveries"
                  description="Monitor delivery status, attempts and retries."
                />
              }
            />
          </Route>
        </Route>

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </Suspense>
  );
}