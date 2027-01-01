
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Clock,
  Copy,
  FolderKanban,
  LoaderCircle,
  RefreshCw,
  Send,
  Webhook,
  Zap,
} from "lucide-react";

import { Link, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { toast } from "sonner";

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

import { useDelivery } from "@/features/deliveries/delivery.queries";

import { DeliveryStatusBadge } from "@/features/deliveries/components/delivery-status-badge";

import type { Delivery } from "@/features/deliveries/delivery.types";

import { DeliveryAttemptTimeline } from "@/features/deliveries/components/delivery-attempt-timeline";

import { ReplayDeliveryDialog } from "@/features/deliveries/components/replay-delivery-dialog";

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "medium",
  }
);

function formatDate(value: string | null) {
  return value
    ? dateFormatter.format(new Date(value))
    : "—";
}

async function copyValue(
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

interface IdentifierProps {
  label: string;
  value: string;
}

function Identifier({
  label,
  value,
}: IdentifierProps) {
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">
        {label}
      </p>

      <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2.5">
        <code className="min-w-0 flex-1 break-all text-xs">
          {value}
        </code>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          aria-label={`Copy ${label}`}
          onClick={() =>
            void copyValue(value, label)
          }
        >
          <Copy className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

interface DetailFieldProps {
  label: string;
  value: string | number;
}

function DetailField({
  label,
  value,
}: DetailFieldProps) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">
        {label}
      </p>

      <p className="wrap-break-word text-sm font-medium">
        {value}
      </p>
    </div>
  );
}

interface DeliveryErrorStateProps {
  title: string;
  description: string;
  onRetry?: () => void;
}

function DeliveryErrorState({
  title,
  description,
  onRetry,
}: DeliveryErrorStateProps) {
  return (
    <Card className="flex min-h-80 flex-col items-center justify-center gap-4 p-6 text-center">
      <CircleAlert className="size-10 text-destructive" />

      <h2 className="font-semibold">
        {title}
      </h2>

      <p className="max-w-md text-sm text-muted-foreground">
        {description}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" asChild>
          <Link to="/deliveries">
            <ArrowLeft className="size-4" />
            Back to deliveries
          </Link>
        </Button>

        {onRetry && (
          <Button onClick={onRetry}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
        )}
      </div>
    </Card>
  );
}

function DeliverySummary({
  delivery,
}: {
  delivery: Delivery;
}) {
  const attemptProgress =
    delivery.maxAttempts > 0
      ? Math.min(
          100,
          (delivery.attemptCount /
            delivery.maxAttempts) *
            100
        )
      : 0;

  const remainingAttempts = Math.max(
    0,
    delivery.maxAttempts -
      delivery.attemptCount
  );

  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Current status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Delivery status
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <DeliveryStatusBadge
            status={delivery.status}
          />

          <p className="text-xs text-muted-foreground">
            Current execution state
          </p>
        </CardContent>
      </Card>

      {/* Attempt usage */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Execution attempts
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="text-2xl font-semibold tabular-nums">
            {delivery.attemptCount}

            <span className="text-base font-normal text-muted-foreground">
              {" / "}
              {delivery.maxAttempts}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Execution attempt budget used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(
              attemptProgress
            )}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${attemptProgress}%`,
              }}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            {remainingAttempts} unused attempts
          </p>
        </CardContent>
      </Card>

      {/* Delivery type */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Delivery type
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="text-xl font-semibold">
            {delivery.replayNumber === 0
              ? "Original"
              : `Replay #${delivery.replayNumber}`}
          </div>

          <p className="text-xs text-muted-foreground">
            {delivery.replayNumber === 0
              ? "Initial webhook delivery"
              : "Manually replayed delivery"}
          </p>
        </CardContent>
      </Card>

      {/* Next execution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Next attempt
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="wrap-break-word text-sm font-semibold">
            {formatDate(
              delivery.nextAttemptAt
            )}
          </p>

          <p className="text-xs text-muted-foreground">
            {delivery.nextAttemptAt
              ? "Scheduled execution time"
              : "No attempt scheduled"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

interface DeliveryDetailsWorkspaceProps {
  projectId: string;
  projectName: string;
  deliveryId: string;
}

function DeliveryDetailsWorkspace({
  projectId,
  projectName,
  deliveryId,
}: DeliveryDetailsWorkspaceProps) {
  const deliveryQuery = useDelivery(
    projectId,
    deliveryId
  );

  const delivery = deliveryQuery.data;

  const httpStatus = isAxiosError(
    deliveryQuery.error
  )
    ? deliveryQuery.error.response?.status
    : undefined;

  const unavailable =
    httpStatus === 404 ||
    httpStatus === 400 ||
    httpStatus === 403;

  return (
    <div className="min-w-0 space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/deliveries">
          <ArrowLeft className="size-4" />
          Back to deliveries
        </Link>
      </Button>

      <PageHeader
        title="Delivery details"
        description="Inspect webhook execution, destination and delivery lifecycle."
        actions={
            <div className="flex flex-wrap items-center gap-2">
            <Button
                variant="outline"
                disabled={deliveryQuery.isFetching}
                onClick={() =>
                void deliveryQuery.refetch()
                }
            >
                <RefreshCw
                className={`size-4 ${
                    deliveryQuery.isFetching
                    ? "animate-spin"
                    : ""
                }`}
                />

                Refresh
            </Button>

            {delivery && !unavailable && (
                <ReplayDeliveryDialog
                key={delivery.id}
                delivery={delivery}
                disabled={deliveryQuery.isError}
                />
            )}
            </div>
        }
        />

      {deliveryQuery.isPending ? (
        <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-6">
          <LoaderCircle className="size-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            Loading delivery details...
          </p>
        </Card>
      ) : unavailable ? (
        <DeliveryErrorState
          title="Delivery unavailable"
          description="This delivery does not exist, is invalid, or is unavailable in the selected project."
        />
      ) : !delivery ? (
        <DeliveryErrorState
          title="Unable to load delivery"
          description="Something went wrong while retrieving delivery details. Please try again."
          onRetry={() =>
            void deliveryQuery.refetch()
          }
        />
      ) : (
        <>
          {deliveryQuery.isError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />

              <p className="text-muted-foreground">
                Unable to refresh delivery details.
                Showing the last successfully
                loaded data.
              </p>
            </div>
          )}

          {/* Delivery identity */}
          <Card className="min-w-0 p-5">
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Send className="size-6" />
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-all font-mono text-lg font-semibold">
                    {delivery.event.type}
                  </h2>

                  <DeliveryStatusBadge
                    status={delivery.status}
                  />
                </div>

                <p className="wrap-break-word text-sm text-muted-foreground">
                  {projectName} ·{" "}
                  {delivery.endpoint.name}
                </p>

                <Identifier
                  label="Delivery ID"
                  value={delivery.id}
                />
              </div>
            </div>
          </Card>

          <DeliverySummary delivery={delivery} />

          {(delivery.status === "FAILED" ||
            delivery.status === "DEAD_LETTER") &&
            (!delivery.endpoint.isActive ||
                delivery.endpoint.deletedAt !== null) && (
                <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4"
                >
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-500" />

                <div className="min-w-0 space-y-2">
                    <p className="text-sm font-medium">
                    Replay unavailable
                    </p>

                    <p className="text-sm text-muted-foreground">
                    {delivery.endpoint.deletedAt
                        ? "The destination endpoint has been deleted."
                        : "Activate the destination endpoint before replaying this delivery."}
                    </p>

                    <Button
                    variant="outline"
                    size="sm"
                    asChild
                    >
                    <Link to="/endpoints">
                        Manage endpoints
                        <ArrowRight className="size-4" />
                    </Link>
                    </Button>
                </div>
                </div>
            )}

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            {/* Associated event */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="size-4 text-primary" />
                  Associated event
                </CardTitle>

                <CardDescription>
                  The event responsible for this delivery.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <DetailField
                  label="Event type"
                  value={delivery.event.type}
                />

                <Identifier
                  label="Event ID"
                  value={delivery.eventId}
                />

                <DetailField
                  label="Event received at"
                  value={formatDate(
                    delivery.event.createdAt
                  )}
                />

                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <Link
                    to={`/events/${delivery.eventId}`}
                  >
                    View event details
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            {/* Destination */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Webhook className="size-4 text-primary" />
                  Destination endpoint
                </CardTitle>

                <CardDescription>
                  Current configuration of the webhook
                  destination.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Endpoint name
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <p className="wrap-break-word text-sm font-medium">
                      {delivery.endpoint.name}
                    </p>

                    {delivery.endpoint.deletedAt ? (
                      <Badge variant="destructive">
                        Deleted
                      </Badge>
                    ) : delivery.endpoint.isActive ? (
                      <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        Inactive
                      </Badge>
                    )}
                  </div>
                </div>

                <Identifier
                  label="Endpoint ID"
                  value={delivery.endpointId}
                />

                <p className="text-xs text-muted-foreground">
                  Endpoint name and availability reflect
                  the current configuration, not a
                  historical snapshot.
                </p>

                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <Link to="/endpoints">
                    Manage endpoints
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Delivery lifecycle */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="size-4 text-primary" />
                Delivery lifecycle
              </CardTitle>

              <CardDescription>
                Recorded timestamps for this delivery.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
                <DetailField
                  label="Created at"
                  value={formatDate(
                    delivery.createdAt
                  )}
                />

                <DetailField
                  label="Last updated"
                  value={formatDate(
                    delivery.updatedAt
                  )}
                />

                <DetailField
                  label="Delivered at"
                  value={formatDate(
                    delivery.deliveredAt
                  )}
                />

                <DetailField
                  label="Next attempt"
                  value={formatDate(
                    delivery.nextAttemptAt
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <DeliveryAttemptTimeline
            key={`${projectId}:${deliveryId}`}
            projectId={projectId}
            deliveryId={deliveryId}
            />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Delivery details refresh every 5 seconds
              while this tab is visible.
            </span>

            <span>
              Timestamps use your local timezone.
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export default function DeliveryDetailsPage() {
  const { deliveryId } = useParams<{
    deliveryId: string;
  }>();

  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  if (isLoading) {
    return (
      <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-6">
        <LoaderCircle className="size-8 animate-spin text-primary" />

        <p className="text-sm text-muted-foreground">
          Loading project...
        </p>
      </Card>
    );
  }

  if (error) {
    return (
      <DeliveryErrorState
        title="Unable to load project"
        description={error}
        onRetry={() => void retryProject()}
      />
    );
  }

  if (!activeProject) {
    return (
      <Card className="flex min-h-80 flex-col items-center justify-center gap-4 p-6 text-center">
        <FolderKanban className="size-10 text-primary" />

        <h2 className="font-semibold">
          Select a project
        </h2>

        <p className="max-w-md text-sm text-muted-foreground">
          Choose a project to inspect its webhook
          deliveries.
        </p>

        <Button asChild>
          <Link to="/projects">
            View projects
          </Link>
        </Button>
      </Card>
    );
  }

  if (!deliveryId) {
    return (
      <DeliveryErrorState
        title="Invalid delivery"
        description="A valid delivery identifier is required."
      />
    );
  }

  return (
    <DeliveryDetailsWorkspace
      key={`${activeProject.id}:${deliveryId}`}
      projectId={activeProject.id}
      projectName={activeProject.name}
      deliveryId={deliveryId}
    />
  );
}
