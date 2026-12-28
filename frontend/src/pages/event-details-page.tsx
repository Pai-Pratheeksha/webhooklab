import {
  ArrowLeft,
  CalendarClock,
  Copy,
  FolderKanban,
  Hash,
  LoaderCircle,
  Radio,
  RefreshCw,
  Webhook,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import { toast } from "sonner";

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
import { getApiErrorMessage } from "@/lib/api-error";

import { useEvent } from "@/features/events/event.queries";
import { EventPayloadViewer } from "@/features/events/components/event-payload-viewer";
import { EventDeliveries } from "@/features/events/components/event-deliveries";

interface EventDetailsWorkspaceProps {
  projectId: string;
  projectName: string;
  eventId: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "medium",
  }
);

async function copyText(
  value: string,
  label: string
) {
  try {
    await navigator.clipboard.writeText(value);

    toast.success(`${label} copied`);
  } catch {
    toast.error(`Unable to copy ${label.toLowerCase()}`);
  }
}

function EventDetailsWorkspace({
  projectId,
  projectName,
  eventId,
}: EventDetailsWorkspaceProps) {
  const eventQuery = useEvent(projectId, eventId);

  if (eventQuery.isPending) {
    return (
      <Card>
        <CardContent className="flex min-h-64 items-center justify-center gap-2">
          <LoaderCircle className="size-5 animate-spin text-muted-foreground" />

          <span className="text-sm text-muted-foreground">
            Loading event details...
          </span>
        </CardContent>
      </Card>
    );
  }

  if (eventQuery.isError) {
    return (
      <Card>
        <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="rounded-full bg-muted p-4">
            <Radio className="size-7 text-muted-foreground" />
          </div>

          <h2 className="text-lg font-semibold">
            Unable to load event
          </h2>

          <p className="max-w-sm text-sm text-destructive">
            {getApiErrorMessage(eventQuery.error)}
          </p>

          <p className="max-w-sm text-sm text-muted-foreground">
            Make sure the event belongs to your
            currently selected project.
          </p>

          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="outline"
              disabled={eventQuery.isFetching}
              onClick={() => void eventQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>

            <Button asChild>
              <Link to="/events">
                Back to events
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const event = eventQuery.data;

  return (
    <div className="min-w-0 space-y-6">
      {/* Project and refresh */}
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

        <Button
          variant="outline"
          size="sm"
          disabled={eventQuery.isFetching}
          onClick={() => void eventQuery.refetch()}
        >
          <RefreshCw
            className={`size-4 ${
              eventQuery.isFetching
                ? "animate-spin"
                : ""
            }`}
          />

          Refresh
        </Button>
      </div>

      {/* Event summary */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-start gap-4">
            <div className="shrink-0 rounded-xl bg-primary/10 p-3">
              <Radio className="size-6 text-primary" />
            </div>

            <div className="min-w-0 space-y-2">
              <Badge variant="secondary">
                Accepted event
              </Badge>

              <CardTitle className="break-all text-xl">
                {event.type}
              </CardTitle>

              <CardDescription>
                Event successfully received and stored
                by WebhookLab.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Event ID
          </p>

          <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
            <code className="min-w-0 break-all text-sm">
              {event.id}
            </code>

            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              aria-label="Copy event ID"
              title="Copy event ID"
              onClick={() =>
                void copyText(event.id, "Event ID")
              }
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Metadata cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardDescription>
                Created at
              </CardDescription>

              <CalendarClock className="size-4 text-muted-foreground" />
            </div>

            <CardTitle className="text-base">
              {dateFormatter.format(
                new Date(event.createdAt)
              )}
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-xs text-muted-foreground">
              Displayed in your local timezone.
            </p>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardDescription>
                Total deliveries
              </CardDescription>

              <Webhook className="size-4 text-muted-foreground" />
            </div>

            <CardTitle className="text-2xl tabular-nums">
              {event._count.deliveries}
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-xs text-muted-foreground">
              Includes original and replayed deliveries.
            </p>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardDescription>
                Idempotency
              </CardDescription>

              <Hash className="size-4 text-muted-foreground" />
            </div>

            <CardTitle className="text-base">
              {event.idempotencyKey
                ? "Key provided"
                : "No key provided"}
            </CardTitle>
          </CardHeader>

          <CardContent>
            <p className="text-xs text-muted-foreground">
              {event.idempotencyKey
                ? "This event has an idempotency key."
                : "This event was submitted without an idempotency key."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Idempotency key */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">
            Idempotency key
          </CardTitle>

          <CardDescription>
            Client-provided identifier used to prevent
            duplicate event creation.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {event.idempotencyKey ? (
            <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
              <code className="min-w-0 break-all text-sm">
                {event.idempotencyKey}
              </code>

              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Copy idempotency key"
                title="Copy idempotency key"
                onClick={() =>
                  void copyText(
                    event.idempotencyKey!,
                    "Idempotency key"
                  )
                }
              >
                <Copy className="size-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No idempotency key was supplied.
            </p>
          )}
        </CardContent>
      </Card>

      <EventPayloadViewer
        key={event.id}
        payload={event.payload}
      />

      <EventDeliveries
        key={`${projectId}:${event.id}`}
        projectId={projectId}
        eventId={event.id}
        />
    </div>
  );
}

export default function EventDetailsPage() {
  const { eventId } = useParams<{
    eventId: string;
  }>();

  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  return (
    <div className="min-w-0 space-y-6">
      <Button
        variant="ghost"
        size="sm"
        asChild
      >
        <Link to="/events">
          <ArrowLeft className="size-4" />
          Back to events
        </Link>
      </Button>

      <PageHeader
        title="Event details"
        description="Inspect event metadata, payload and associated webhook deliveries."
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
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
            <FolderKanban className="size-8 text-muted-foreground" />

            <h2 className="text-lg font-semibold">
              Select a project
            </h2>

            <p className="max-w-sm text-sm text-muted-foreground">
              Select the project containing this event
              to inspect its details.
            </p>

            <Button asChild>
              <Link to="/projects">
                View projects
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : !eventId || !UUID_PATTERN.test(eventId) ? (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
            <h2 className="text-lg font-semibold">
              Invalid event ID
            </h2>

            <p className="text-sm text-muted-foreground">
              The supplied event identifier is invalid.
            </p>

            <Button asChild>
              <Link to="/events">
                Back to events
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <EventDetailsWorkspace
          key={`${activeProject.id}:${eventId}`}
          projectId={activeProject.id}
          projectName={activeProject.name}
          eventId={eventId}
        />
      )}
    </div>
  );
}