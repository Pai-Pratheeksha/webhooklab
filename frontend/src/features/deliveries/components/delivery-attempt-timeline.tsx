
import { useState } from "react";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Inbox,
  LoaderCircle,
  RefreshCw,
  Timer,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useDeliveryAttempts } from "../delivery.queries";

import type {
  DeliveryAttempt,
  DeliveryAttemptStatus,
} from "../delivery.types";

import { AttemptResponseViewer } from "./attempt-response-viewer";

const PAGE_SIZE = 10;

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "medium",
  }
);

const attemptStatusConfig = {
  STARTED: {
    label: "In progress",
    icon: LoaderCircle,
    className:
      "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  },

  SUCCEEDED: {
    label: "Succeeded",
    icon: CircleCheck,
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },

  FAILED: {
    label: "Failed",
    icon: CircleX,
    className:
      "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  },

  ABANDONED: {
    label: "Abandoned",
    icon: CircleAlert,
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
} satisfies Record<
  DeliveryAttemptStatus,
  {
    label: string;
    icon: typeof CircleCheck;
    className: string;
  }
>;

function formatDate(value: string | null) {
  return value
    ? dateFormatter.format(new Date(value))
    : "—";
}

function formatDuration(durationMs: number | null) {
  if (durationMs === null) {
    return "—";
  }

  if (durationMs < 1_000) {
    return `${durationMs} ms`;
  }

  return `${(durationMs / 1_000).toFixed(2)} s`;
}

function AttemptStatusBadge({
  status,
}: {
  status: DeliveryAttemptStatus;
}) {
  const config = attemptStatusConfig[status];

  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={config.className}
    >
      <Icon
        className={`size-3 ${
          status === "STARTED"
            ? "animate-spin"
            : ""
        }`}
      />

      {config.label}
    </Badge>
  );
}

function HttpStatusBadge({
  statusCode,
}: {
  statusCode: number | null;
}) {
  if (statusCode === null) {
    return (
      <span className="text-sm text-muted-foreground">
        No HTTP status recorded
      </span>
    );
  }

  const className =
    statusCode >= 200 && statusCode < 300
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : statusCode >= 400
        ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"
        : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";

  return (
    <Badge
      variant="outline"
      className={`font-mono ${className}`}
    >
      HTTP {statusCode}
    </Badge>
  );
}

interface AttemptTimelineItemProps {
  attempt: DeliveryAttempt;
  isLast: boolean;
}

function AttemptTimelineItem({
  attempt,
  isLast,
}: AttemptTimelineItemProps) {
  const config = attemptStatusConfig[attempt.status];

  const Icon = config.icon;

  return (
    <div className="relative flex min-w-0 gap-3 sm:gap-4">
      {/* Timeline connector */}
      {!isLast && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-4 top-8 w-px bg-border"
        />
      )}

      {/* Timeline marker */}
      <div
        className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border ${config.className}`}
      >
        <Icon
          className={`size-4 ${
            attempt.status === "STARTED"
              ? "animate-spin"
              : ""
          }`}
        />
      </div>

      {/* Attempt information */}
      <div
        className={`min-w-0 flex-1 ${
          isLast ? "" : "pb-6"
        }`}
      >
        <div className="min-w-0 space-y-4 rounded-lg border bg-muted/20 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">
                Attempt #{attempt.attemptNumber}
              </h3>

              <p className="text-xs text-muted-foreground">
                Webhook execution
              </p>
            </div>

            <AttemptStatusBadge
              status={attempt.status}
            />
          </div>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* HTTP status */}
            <div className="min-w-0 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                HTTP response
              </p>

              <HttpStatusBadge
                statusCode={attempt.statusCode}
              />
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Timer className="size-3.5" />
                Duration
              </p>

              <p className="text-sm font-medium tabular-nums">
                {formatDuration(
                  attempt.durationMs
                )}
              </p>
            </div>

            {/* Started at */}
            <div className="min-w-0 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Clock className="size-3.5" />
                Started at
              </p>

              <p className="wrap-break-word text-sm font-medium">
                {formatDate(
                  attempt.startedAt
                )}
              </p>
            </div>

            {/* Completed at */}
            <div className="min-w-0 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Completed at
              </p>

              <p className="wrap-break-word text-sm font-medium">
                {formatDate(
                  attempt.completedAt
                )}
              </p>
            </div>
          </div>

          <div className="min-w-0 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              Attempt ID
            </p>

            <code className="mt-1 block break-all text-xs">
              {attempt.id}
            </code>
          </div>
          <AttemptResponseViewer attempt={attempt} />
        </div>
      </div>
    </div>
  );
}

interface DeliveryAttemptTimelineProps {
  projectId: string;
  deliveryId: string;
}

export function DeliveryAttemptTimeline({
  projectId,
  deliveryId,
}: DeliveryAttemptTimelineProps) {
  const [page, setPage] = useState(1);

  const attemptsQuery = useDeliveryAttempts(
    projectId,
    deliveryId,
    {
      page,
      limit: PAGE_SIZE,
    }
  );

  const attempts =
    attemptsQuery.data?.attempts ?? [];

  const pagination =
    attemptsQuery.data?.pagination;

  const total = pagination?.total ?? 0;

  const totalPages =
    pagination?.totalPages ?? 0;

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-4 text-primary" />
              Execution attempts
            </CardTitle>

            <CardDescription>
              Chronological history of webhook
              execution attempts for this delivery.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pagination && (
              <Badge variant="secondary">
                {total}{" "}
                {total === 1
                  ? "attempt"
                  : "attempts"}
              </Badge>
            )}

            <Button
              variant="outline"
              size="sm"
              disabled={attemptsQuery.isFetching}
              onClick={() =>
                void attemptsQuery.refetch()
              }
            >
              <RefreshCw
                className={`size-3.5 ${
                  attemptsQuery.isFetching
                    ? "animate-spin"
                    : ""
                }`}
              />

              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-5">
        {attemptsQuery.isPending ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3">
            <LoaderCircle className="size-7 animate-spin text-primary" />

            <p className="text-sm text-muted-foreground">
              Loading execution attempts...
            </p>
          </div>
        ) : attemptsQuery.isError ? (
          <div
            role="alert"
            className="flex min-h-48 flex-col items-center justify-center gap-3 p-4 text-center"
          >
            <CircleAlert className="size-8 text-destructive" />

            <h3 className="text-sm font-semibold">
              Unable to load execution attempts
            </h3>

            <p className="max-w-sm text-xs text-muted-foreground">
              Execution history could not be
              retrieved. Please try again.
            </p>

            <Button
              variant="outline"
              size="sm"
              disabled={attemptsQuery.isFetching}
              onClick={() =>
                void attemptsQuery.refetch()
              }
            >
              Try again
            </Button>
          </div>
        ) : attempts.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-4 text-center">
            <Inbox className="size-9 text-muted-foreground" />

            <h3 className="text-sm font-semibold">
              No execution attempts recorded
            </h3>

            <p className="max-w-sm text-xs text-muted-foreground">
              Execution attempts will appear here
              when the delivery worker begins
              processing this delivery.
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            {attempts.map((attempt, index) => (
              <AttemptTimelineItem
                key={attempt.id}
                attempt={attempt}
                isLast={
                  index === attempts.length - 1
                }
              />
            ))}
          </div>
        )}

        {pagination && !attemptsQuery.isError &&
          totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-xs text-muted-foreground">
                {total} recorded attempts
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage((current) =>
                      Math.max(1, current - 1)
                    )
                  }
                >
                  <ArrowLeft className="size-4" />
                  Previous
                </Button>

                <span className="text-xs text-muted-foreground">
                  Page {page} of {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    page >= totalPages ||
                    page >= 10_000
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.min(
                        current + 1,
                        totalPages,
                        10_000
                      )
                    )
                  }
                >
                  Next
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
          <span>
            Automatically refreshes every 5 seconds
            while this tab is visible.
          </span>

          <span>
            Ordered by attempt number.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
