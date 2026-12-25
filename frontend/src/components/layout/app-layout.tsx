
import { Outlet } from "react-router-dom";

import { AppSidebar } from "./app-sidebar";
import { AppHeader } from "./app-header";

import { ProjectProvider } from
  "@/features/projects/project-provider";

export function AppLayout() {
  return (
    <ProjectProvider>
      <div className="min-h-screen bg-background">
        <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
          <AppSidebar />
        </div>

        <div className="flex min-h-screen min-w-0 flex-col lg:pl-64">
          <AppHeader />

          <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-[1600px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </ProjectProvider>
  );
}
