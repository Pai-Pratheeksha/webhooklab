import { useState } from "react";

import {
  ArrowRight,
  FolderKanban,
  History,
  KeyRound,
  LoaderCircle,
  Radio,
  RefreshCw,
  Send,
  Webhook,
} from "lucide-react";

import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/shared/page-header";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useActiveProject } from "@/hooks/use-project";

import { EventHistory } from "@/features/events/components/event-history";
import { PublishEventForm } from "@/features/events/components/publish-event-form";
import { PublishEventResult } from "@/features/events/components/publish-event-result";

import { eventKeys } from "@/features/events/event.queries";
import { deliveryKeys } from "@/features/deliveries/delivery.queries";

import type { PublishEventResponse } from "@/features/events/event.types";

type EventView = "history" | "publish";

interface EventWorkspaceProps {
  projectId: string;
  projectName: string;
}

interface PublishWorkspaceProps {
  projectId: string;
  projectName: string;
  onPublished: (result: PublishEventResponse) => void;
  onViewHistory: () => void;
}

function PublishWorkspace({
  projectId,
  projectName,
  onPublished,
  onViewHistory,
}: PublishWorkspaceProps) {
  const [result, setResult] =
    useState<PublishEventResponse | null>(null);

  function handlePublished(
    publishedResult: PublishEventResponse
  ) {
    setResult(publishedResult);
    onPublished(publishedResult);
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {/* Publishing form */}
      <PublishEventForm
        projectName={projectName}
        onPublished={handlePublished}
        onPublishStart={() => setResult(null)}
      />

      {/* Result and supporting information */}
      <div className="min-w-0 space-y-6">
        {result ? (
          <div className="space-y-3">
            <PublishEventResult
              projectId={projectId}
              result={result}
              onDismiss={() => setResult(null)}
            />

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={onViewHistory}
            >
              <History className="size-4" />
              View project event history
            </Button>
          </div>
        ) : (
          <Card>
            <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="rounded-full bg-muted p-4">
                <Radio className="size-7 text-muted-foreground" />
              </div>

              <h3 className="font-semibold">
                No event published yet
              </h3>

              <p className="max-w-xs text-sm text-muted-foreground">
                Publish an event to inspect its response,
                event ID and delivery count.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Quick links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Before publishing
            </CardTitle>

            <CardDescription>
              Prepare your project for event ingestion
              and webhook delivery.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <Link
              to="/api-keys"
              className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <div className="rounded-md bg-primary/10 p-2">
                <KeyRound className="size-4 text-primary" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  API keys
                </p>

                <p className="text-xs text-muted-foreground">
                  Create or manage publishing credentials.
                </p>
              </div>

              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>

            <Link
              to="/endpoints"
              className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <div className="rounded-md bg-primary/10 p-2">
                <Webhook className="size-4 text-primary" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  Endpoints
                </p>

                <p className="text-xs text-muted-foreground">
                  Configure webhook destinations
                  and subscriptions.
                </p>
              </div>

              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </CardContent>
        </Card>

        {/* Processing information */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              How event publishing works
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            {[
              {
                title: "Authenticate",
                description:
                  "The API key identifies and authorizes the publishing project.",
              },
              {
                title: "Accept event",
                description:
                  "The event is validated and stored in the database.",
              },
              {
                title: "Create deliveries",
                description:
                  "Deliveries are created for matching active endpoints.",
              },
              {
                title: "Process asynchronously",
                description:
                  "Background workers handle delivery attempts and retries.",
              },
            ].map((step, index) => (
              <div
                key={step.title}
                className="flex items-start gap-3"
              >
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {index + 1}
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {step.title}
                  </p>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EventWorkspace({
  projectId,
  projectName,
}: EventWorkspaceProps) {
  const [view, setView] =
    useState<EventView>("history");

  const queryClient = useQueryClient();

  function handlePublished() {
    // The publishing API key determines the destination
    // project, which may differ from the selected project.
    // Invalidate all cached event and delivery queries.
    void queryClient.invalidateQueries({
      queryKey: eventKeys.all,
    });

    void queryClient.invalidateQueries({
      queryKey: deliveryKeys.all,
    });
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* Selected project and primary action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <FolderKanban className="size-4 shrink-0 text-muted-foreground" />

          <span className="text-sm text-muted-foreground">
            Current project:
          </span>

          <Badge
            variant="secondary"
            className="max-w-full whitespace-normal break-all"
          >
            {projectName}
          </Badge>
        </div>

        {view === "history" && (
          <Button
            type="button"
            onClick={() => setView("publish")}
          >
            <Send className="size-4" />
            Publish event
          </Button>
        )}
      </div>

      {/* Workspace navigation */}
      <div
        role="group"
        aria-label="Event workspace views"
        className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1 sm:w-fit"
      >
        <Button
          type="button"
          variant={
            view === "history"
              ? "secondary"
              : "ghost"
          }
          size="sm"
          aria-pressed={view === "history"}
          className="flex-1 sm:flex-none"
          onClick={() => setView("history")}
        >
          <History className="size-4" />
          Event history
        </Button>

        <Button
          type="button"
          variant={
            view === "publish"
              ? "secondary"
              : "ghost"
          }
          size="sm"
          aria-pressed={view === "publish"}
          className="flex-1 sm:flex-none"
          onClick={() => setView("publish")}
        >
          <Send className="size-4" />
          Publish event
        </Button>
      </div>

      {/* Active workspace */}
      {view === "history" ? (
        <EventHistory
          projectId={projectId}
          onPublish={() => setView("publish")}
        />
      ) : (
        <PublishWorkspace
          projectId={projectId}
          projectName={projectName}
          onPublished={handlePublished}
          onViewHistory={() => setView("history")}
        />
      )}
    </div>
  );
}

export default function EventsPage() {
  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Events"
        description="Publish events, inspect event history and monitor associated webhook deliveries."
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex min-h-64 items-center justify-center gap-2">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" />

            <span className="text-sm text-muted-foreground">
              Loading project...
            </span>
          </CardContent>
        </Card>
      ) : error ? (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-sm text-destructive">
              {error}
            </p>

            <Button
              variant="outline"
              onClick={() => void retryProject()}
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : !activeProject ? (
        <Card>
          <CardContent className="flex min-h-80 flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="rounded-full bg-muted p-4">
              <FolderKanban className="size-8 text-muted-foreground" />
            </div>

            <h2 className="text-lg font-semibold">
              Select a project
            </h2>

            <p className="max-w-sm text-sm text-muted-foreground">
              Select or create a project to access
              event history and publish new events.
            </p>

            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/projects">
                  View projects
                </Link>
              </Button>

              <Button variant="outline" asChild>
                <Link to="/projects?create=1">
                  Create project
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EventWorkspace
          key={activeProject.id}
          projectId={activeProject.id}
          projectName={activeProject.name}
        />
      )}
    </div>
  );
}