import { useState } from "react";
import { ChevronRight, Menu } from "lucide-react";
import { useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { ProjectSwitcher } from
  "@/features/projects/components/project-switcher";

import { AppSidebar } from "./app-sidebar";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

const pageTitles: Record<string, string> = {
  "/": "Overview",
  "/projects": "Projects",
  "/endpoints": "Endpoints",
  "/api-keys": "API Keys",
  "/events": "Events",
  "/deliveries": "Deliveries",
};

function getPageTitle(pathname: string): string {
  const normalizedPath =
    pathname.replace(/\/+$/, "") || "/";

  if (normalizedPath.startsWith("/events/")) {
    return "Event details";
  }

  if (normalizedPath.startsWith("/deliveries/")) {
    return "Delivery details";
  }

  return pageTitles[normalizedPath] ?? "Workspace";
}

export function AppHeader() {
  const { pathname } = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const pageTitle = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Sheet
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
        >
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>

          <SheetContent
            side="left"
            className="w-64 gap-0 p-0"
          >
            <SheetTitle className="sr-only">
              Navigation
            </SheetTitle>

            <SheetDescription className="sr-only">
              Navigate between WebhookLab pages.
            </SheetDescription>

            <AppSidebar
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <span className="hidden text-sm text-muted-foreground md:inline">
          Workspace
        </span>

        <ChevronRight className="hidden size-4 text-muted-foreground md:block" />

        <span className="truncate text-sm font-medium">
          {pageTitle}
        </span>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <ProjectSwitcher />

        <div className="mx-1 h-6 w-px bg-border" />

        <ThemeToggle />

        <UserMenu />
      </div>
    </header>
  );
}