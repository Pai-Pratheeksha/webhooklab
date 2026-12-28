import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Clock,
  Fingerprint,
  Layers,
  LoaderCircle,
  Repeat2,
  RefreshCw,
  X,
} from "lucide-react";

import axios from "axios";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useEvent } from "../event.queries";

import type { PublishEventResponse } from "../event.types";

interface PublishEventResultProps {
  projectId: string;
  result: PublishEventResponse;
  onDismiss: () => void;
}

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "medium",
  }
);

export function PublishEventResult({
  projectId,
  result,
  onDismiss,
}: PublishEventResultProps) {
  const { event, deliveryCount, duplicate } = result;

  const eventQuery = useEvent(projectId, event.id, {
    poll: false,
  });

  const eventAccessible = eventQuery.isSuccess;

  const eventNotFound =
    eventQuery.isError &&
    axios.isAxiosError(eventQuery.error) &&
    eventQuery.error.response?.status === 404;

  async function handleCopyEventId() {
    try {
      await navigator.clipboard.writeText(event.id);

      toast.success("Event ID copied");
    } catch {
      toast.error(
        "Unable to copy. Select and copy the event ID manually."
      );
    }
  }

  return (
    <Card className="min-w-0 border-emerald-500/25">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {duplicate ? (
                <Repeat2 className="size-5 text-blue-600 dark:text-blue-400" />
              ) : (
                <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
              )}

              <CardTitle>
                {duplicate
                  ? "Existing event returned"
                  : "Event accepted"}
              </CardTitle>

              <Badge
                variant="outline"
                className={
                  duplicate
                    ? "border-blue-500/30 text-blue-600 dark:text-blue-400"
                    : "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                }
              >
                {duplicate ? "200 OK" : "202 Accepted"}
              </Badge>
            </div>

            <CardDescription>
              {duplicate
                ? "An identical event was previously accepted with this idempotency key."
                : "Your event has been accepted for asynchronous processing."}
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Dismiss publishing result"
            onClick={onDismiss}
            className="shrink-0"
          >
            <X className="size-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-5">
        {/* Event ID */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Fingerprint className="size-4 text-muted-foreground" />
            Event ID
          </div>

          <div className="flex min-w-0 items-center gap-2 rounded-md border bg-muted/30 p-3">
            <code className="min-w-0 flex-1 break-all text-xs">
              {event.id}
            </code>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Copy event ID"
              onClick={handleCopyEventId}
              className="size-7 shrink-0"
            >
              <Copy className="size-4" />
            </Button>
          </div>
        </div>

        {/* Event type */}
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Event type
          </p>

          <Badge
            variant="secondary"
            className="max-w-full whitespace-normal break-all font-mono"
          >
            {event.type}
          </Badge>
        </div>

        {/* Event metadata */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-lg border p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Layers className="size-4" />

              {duplicate
                ? "Original deliveries"
                : "Deliveries created"}
            </div>

            <p className="text-2xl font-semibold tabular-nums">
              {deliveryCount}
            </p>
          </div>

          <div className="space-y-2 rounded-lg border p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="size-4" />
              Created at
            </div>

            <p className="text-sm font-medium">
              {dateFormatter.format(
                new Date(event.createdAt)
              )}
            </p>
          </div>
        </div>

        {/* Processing information */}
        <div className="rounded-lg border bg-muted/30 p-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {duplicate
              ? "No additional event or deliveries were created by this request."
              : deliveryCount === 0
                ? "The event was stored successfully, but no active endpoints matched its event type."
                : "Webhook deliveries have been scheduled for asynchronous processing. Acceptance does not guarantee successful delivery."}
          </p>
        </div>

        {/* Event details navigation */}
        <div className="space-y-3 border-t pt-4">
          {eventQuery.isPending ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Checking event availability...
            </div>
          ) : eventAccessible ? (
            <Button asChild className="w-full">
              <Link to={`/events/${event.id}`}>
                View event details
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          ) : eventNotFound ? (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                Event unavailable in this project
              </p>

              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Publishing succeeded, but this event is not
                accessible in the selected project. The API
                key may belong to another project. Select
                the appropriate project to inspect its history.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Publishing succeeded, but event availability
                could not be verified.
              </p>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={eventQuery.isFetching}
                onClick={() => void eventQuery.refetch()}
              >
                <RefreshCw className="size-4" />
                Retry availability check
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}