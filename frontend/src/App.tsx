
import {
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AppLayout } from "@/components/layout/app-layout";
import { OverviewPage } from "@/pages/overview-page";
import { FeaturePage } from "@/pages/feature-page";

export default function App() {
  return (
    <Routes>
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

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Route>
    </Routes>
  );
}
