
import {
  Zap,
  Send,
  CircleCheck,
  CircleAlert,
  Activity,
  Inbox,
  ArrowRight,
  Plus,
  FolderKanban,
  Webhook,
  KeyRound,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { PageHeader } from "@/components/shared/page-header";
import { useActiveProject } from "@/hooks/use-project";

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

const setupSteps = [
  {
    title: "Configure an endpoint",
    description: "Register a webhook destination.",
    href: "/endpoints",
    icon: Webhook,
  },
  {
    title: "Generate an API key",
    description: "Authenticate event publishing.",
    href: "/api-keys",
    icon: KeyRound,
  },
  {
    title: "Publish your first event",
    description: "Start delivering webhooks.",
    href: "/events",
    icon: Zap,
  },
];

export function OverviewPage() {
  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Loading your project workspace."
        />

        <Card className="flex min-h-80 flex-col items-center justify-center p-6">
          <LoaderCircle className="mb-4 size-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            Loading project...
          </p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Manage your webhook workspace."
        />

        <Card className="flex min-h-80 flex-col items-center justify-center p-6 text-center">
          <CircleAlert className="mb-4 size-10 text-destructive" />

          <h2 className="font-semibold">
            Unable to load project
          </h2>

          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {error}
          </p>

          <Button
            variant="outline"
            className="mt-5"
            onClick={() => void retryProject()}
          >
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Monitor and manage your webhook infrastructure."
        />

        <Card className="flex min-h-96 flex-col items-center justify-center p-8 text-center">
          <div className="mb-5 flex size-20 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderKanban className="size-10" />
          </div>

          <h2 className="text-xl font-semibold">
            Select a project to get started
          </h2>

          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Choose an existing project or create a new
            one to manage webhook endpoints, API keys,
            events and deliveries.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/projects">
                <FolderKanban className="size-4" />
                View projects
              </Link>
            </Button>

            <Button variant="outline" asChild>
              <Link to="/projects?create=1">
                <Plus className="size-4" />
                Create project
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Monitor and manage your webhook infrastructure."
        actions={
          <Button variant="outline" asChild>
            <Link to="/projects">
              <FolderKanban className="size-4" />
              Manage projects
            </Link>
          </Button>
        }
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FolderKanban className="size-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="wrap-break-word text-lg font-semibold">
                {activeProject.name}
              </h2>

              <Badge variant="secondary">
                Active workspace
              </Badge>
            </div>

            <p className="mt-1 wrap-break-word text-sm text-muted-foreground">
              {activeProject.description ||
                "No project description provided."}
            </p>
          </div>
        </div>
      </Card>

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
                Awaiting monitoring integration
              </p>

              <p className="mt-2 max-w-xs text-xs text-muted-foreground">
                Delivery metrics for this project will
                appear here when monitoring is connected.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Getting started</CardTitle>

            <CardDescription>
              Set up your project's webhook infrastructure.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                <CircleCheck className="size-4" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  Create a project
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  Your workspace is ready.
                </p>
              </div>
            </div>

            {setupSteps.map((step) => (
              <Link
                key={step.href}
                to={step.href}
                className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <step.icon className="size-4" />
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
              Delivery monitoring not connected yet
            </p>

            <p className="mt-2 text-xs text-muted-foreground">
              Recent deliveries for this project will
              appear here.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
