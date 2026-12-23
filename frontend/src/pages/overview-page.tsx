
import {
  Zap,
  Send,
  CircleCheck,
  CircleAlert,
  Activity,
  Inbox,
  ArrowRight,
  Plus,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";

const metrics = [
  {
    label: "Total events",
    icon: Zap,
    description: "Events received",
    color: "text-indigo-500",
  },
  {
    label: "Total deliveries",
    icon: Send,
    description: "Webhook deliveries created",
    color: "text-blue-500",
  },
  {
    label: "Success rate",
    icon: CircleCheck,
    description: "Successful deliveries",
    color: "text-emerald-500",
  },
  {
    label: "Failed deliveries",
    icon: CircleAlert,
    description: "Deliveries requiring attention",
    color: "text-red-500",
  },
];

export function OverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Monitor and manage your webhook infrastructure."
        actions={
          <Button asChild>
            <Link to="/projects">
              <Plus className="size-4" />
              Create project
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {metric.label}
              </CardTitle>

              <metric.icon
                className={`size-5 ${metric.color}`}
              />
            </CardHeader>

            <CardContent>
              <div className="text-3xl font-semibold tracking-tight">
                —
              </div>

              <p className="mt-2 text-xs text-muted-foreground">
                {metric.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Delivery activity</CardTitle>
            <CardDescription>
              Track webhook delivery performance over time.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="flex min-h-64 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-6 text-center">
              <Activity className="mb-4 size-9 text-muted-foreground" />

              <p className="text-sm font-medium">
                Awaiting delivery data
              </p>

              <p className="mt-2 max-w-xs text-xs text-muted-foreground">
                Delivery activity will appear here once
                your projects are connected.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Getting started</CardTitle>
            <CardDescription>
              Set up your webhook infrastructure.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {[
              {
                title: "Create a project",
                description: "Organize your webhook resources.",
                href: "/projects",
              },
              {
                title: "Configure an endpoint",
                description: "Register a webhook destination.",
                href: "/endpoints",
              },
              {
                title: "Generate an API key",
                description: "Authenticate event publishing.",
                href: "/api-keys",
              },
              {
                title: "Publish your first event",
                description: "Start delivering webhooks.",
                href: "/events",
              },
            ].map((step, index) => (
              <Link
                key={step.href}
                to={step.href}
                className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                  {index + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {step.title}
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    {step.description}
                  </p>
                </div>

                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent deliveries</CardTitle>
            <CardDescription className="mt-1">
              Monitor your latest webhook delivery attempts.
            </CardDescription>
          </div>

          <Button variant="outline" asChild>
            <Link to="/deliveries">
              View all
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </CardHeader>

        <CardContent>
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <Inbox className="mb-3 size-9 text-muted-foreground" />

            <p className="text-sm font-medium">
              No delivery data available
            </p>

            <p className="mt-2 text-xs text-muted-foreground">
              Your latest webhook deliveries will appear here.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
