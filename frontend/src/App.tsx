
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

const ProjectsPage = lazy(() =>
  import("@/pages/projects-page").then((module) => ({
    default: module.ProjectsPage,
  }))
);

const EventsPage = lazy(
  () => import("@/pages/events-page")
);

const EventDetailsPage = lazy(
  () => import("@/pages/event-details-page")
);

const EndpointsPage = lazy(
  () => import("@/pages/endpoints-page")
);

const ApiKeysPage = lazy(
  () => import("@/pages/api-keys-page")
);

const DeliveriesPage = lazy(
  () => import("@/pages/deliveries-page")
);

const DeliveryDetailsPage = lazy(
  () => import("@/pages/delivery-details-page")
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
              element={<ProjectsPage />}
            />

            <Route
              path="endpoints"
              element={<EndpointsPage />}
            />

            <Route
              path="api-keys"
              element={<ApiKeysPage />}
            />

            <Route
              path="events"
              element={<EventsPage />}
            />

            <Route
              path="events/:eventId"
              element={<EventDetailsPage />}
            />

            <Route
              path="deliveries"
              element={<DeliveriesPage />}
            />

            <Route
              path="deliveries/:deliveryId"
              element={<DeliveryDetailsPage />}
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