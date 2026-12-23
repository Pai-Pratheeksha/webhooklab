
import {
  LayoutDashboard,
  FolderKanban,
  Webhook,
  KeyRound,
  Zap,
  Send,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";

const navigation = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Endpoints", href: "/endpoints", icon: Webhook },
  { label: "API Keys", href: "/api-keys", icon: KeyRound },
  { label: "Events", href: "/events", icon: Zap },
  { label: "Deliveries", href: "/deliveries", icon: Send },
];

interface AppSidebarProps {
  onNavigate?: () => void;
}

export function AppSidebar({ onNavigate }: AppSidebarProps) {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center gap-3 border-b px-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Webhook className="size-5" />
        </div>

        <div>
          <p className="text-base font-semibold tracking-tight text-foreground">
            WebhookLab
          </p>
          <p className="text-[11px] text-muted-foreground">
            Developer Platform
          </p>
        </div>
      </div>

      <nav
        aria-label="Main navigation"
        className="flex-1 space-y-1 overflow-y-auto p-3"
      >
        <p className="mb-3 mt-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Workspace
        </p>

        {navigation.map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            end={item.href === "/"}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-muted",
              )
            }
          >
            <item.icon className="size-4.5 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t p-4">
        <div className="rounded-lg border bg-background p-3">
          <p className="text-xs font-medium text-foreground">
            WebhookLab
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Reliable by design.
          </p>
          <p className="mt-3 text-[10px] text-muted-foreground">
            Version 0.1.0
          </p>
        </div>
      </div>
    </aside>
  );
}
