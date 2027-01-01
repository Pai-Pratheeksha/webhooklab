import {
  ArrowRight,
  ChevronRight,
  CircleAlert,
  Inbox,
  RefreshCw,
} from "lucide-react";

import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import {
  useDeliveries,
} from "@/features/deliveries/delivery.queries";

import {
  DeliveryStatusBadge,
} from "@/features/deliveries/components/delivery-status-badge";

import {
  getApiErrorMessage,
} from "@/lib/api-error";

interface RecentDeliveriesProps {
  projectId: string;
}

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }
);

export function RecentDeliveries({
  projectId,
}: RecentDeliveriesProps) {
  const deliveriesQuery = useDeliveries(
    projectId,
    {
      page: 1,
      limit: 5,
    }
  );

  const deliveries =
    deliveriesQuery.data?.deliveries ?? [];

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 sm:flex-row">
        <div>
          <CardTitle>
            Recent deliveries
          </CardTitle>

          <CardDescription className="mt-1">
            Your five most recently created webhook
            deliveries.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh recent deliveries"
            title="Refresh recent deliveries"
            disabled={deliveriesQuery.isFetching}
            onClick={() =>
              void deliveriesQuery.refetch()
            }
          >
            <RefreshCw
              className={`size-4 ${
                deliveriesQuery.isFetching
                  ? "animate-spin"
                  : ""
              }`}
            />
          </Button>

          <Button
            variant="outline"
            size="sm"
            asChild
          >
            <Link to="/deliveries">
              View all
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {deliveriesQuery.isError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3"
          >
            <div className="flex items-start gap-2">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />

              <div className="space-y-1">
                <p className="text-sm font-medium">
                  Unable to refresh deliveries
                </p>

                <p className="text-xs text-muted-foreground">
                  {deliveriesQuery.data
                    ? "Showing previously loaded deliveries."
                    : getApiErrorMessage(
                        deliveriesQuery.error
                      )}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              disabled={deliveriesQuery.isFetching}
              onClick={() =>
                void deliveriesQuery.refetch()
              }
            >
              Try again
            </Button>
          </div>
        )}

        {deliveriesQuery.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map(
              (_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-lg border p-4"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-32 max-w-full" />
                    <Skeleton className="h-3 w-48 max-w-full" />
                  </div>

                  <Skeleton className="h-6 w-20" />
                </div>
              )
            )}
          </div>
        ) : deliveries.length === 0 ? (
          deliveriesQuery.data && (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-6 text-center">
              <Inbox className="mb-3 size-9 text-muted-foreground" />

              <p className="text-sm font-medium">
                No deliveries yet
              </p>

              <p className="mt-2 max-w-sm text-xs text-muted-foreground">
                Configure an endpoint and publish a
                matching event to start delivering
                webhooks.
              </p>

              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                asChild
              >
                <Link to="/events">
                  Go to events
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          )
        ) : (
          <div className="divide-y rounded-lg border">
            {deliveries.map((delivery) => (
              <Link
                key={delivery.id}
                to={`/deliveries/${delivery.id}`}
                className="group flex flex-wrap items-center gap-3 p-4 transition-colors first:rounded-t-lg last:rounded-b-lg hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:flex-nowrap"
              >
                <div className="min-w-0 flex-1 basis-48 space-y-1">
                  <p className="wrap-break-word text-sm font-medium group-hover:text-primary">
                    {delivery.event.type}
                  </p>

                  <p className="wrap-break-word text-xs text-muted-foreground">
                    {delivery.endpoint.name}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {delivery.replayNumber === 0
                        ? "Original"
                        : `Replay #${delivery.replayNumber}`}
                    </span>

                    <span aria-hidden="true">
                      ·
                    </span>

                    <span>
                      {delivery.attemptCount}/
                      {delivery.maxAttempts} attempts
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <DeliveryStatusBadge
                    status={delivery.status}
                  />

                  <span className="text-xs text-muted-foreground">
                    {dateFormatter.format(
                      new Date(delivery.createdAt)
                    )}
                  </span>
                </div>

                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        )}

        <p className="mt-4 text-xs text-muted-foreground">
          Automatically refreshes every 5 seconds.
          Timestamps use your local timezone.
        </p>
      </CardContent>
    </Card>
  );
}