import { Outlet } from "react-router-dom";

import {
  Webhook,
  ShieldCheck,
  RefreshCw,
  Activity,
} from "lucide-react";

import { ThemeToggle } from "./theme-toggle";

const features = [
  {
    icon: ShieldCheck,
    title: "Secure by design",
    description: "Protected endpoints and signed webhook payloads.",
  },
  {
    icon: RefreshCw,
    title: "Reliable delivery",
    description: "Automatic retries and failure recovery.",
  },
  {
    icon: Activity,
    title: "Complete visibility",
    description: "Monitor events, deliveries and delivery attempts.",
  },
];

export function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#111827] p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-indigo-600/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-600">
            <Webhook className="size-6" />
          </div>

          <div>
            <p className="text-xl font-semibold">
              WebhookLab
            </p>
            <p className="text-xs text-slate-400">
              Developer Platform
            </p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <span className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs text-indigo-300">
            Webhook infrastructure
          </span>

          <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Reliable webhooks.
            <br />
            <span className="text-indigo-400">
              Built for developers.
            </span>
          </h1>

          <p className="mt-5 leading-relaxed text-slate-400">
            Deliver, monitor and manage your events
            through one reliable platform.
          </p>

          <div className="mt-10 space-y-6">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="flex items-start gap-4"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800">
                  <feature.icon className="size-5 text-indigo-400" />
                </div>

                <div>
                  <p className="text-sm font-medium">
                    {feature.title}
                  </p>

                  <p className="mt-1 text-sm text-slate-400">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          WebhookLab · Reliable by design
        </p>
      </aside>

      <main className="relative flex min-h-screen flex-col items-center justify-center px-6 py-16">
        <div className="absolute right-6 top-6">
          <ThemeToggle />
        </div>

        <div className="mb-8 flex items-center gap-3 lg:hidden">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Webhook className="size-6" />
          </div>

          <span className="text-xl font-semibold">
            WebhookLab
          </span>
        </div>

        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </main>
    </div>
  );
}