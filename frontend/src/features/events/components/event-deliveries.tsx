import { useState } from "react";
import { Link } from "react-router-dom";

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  LoaderCircle,
  RefreshCw,
  Webhook,
} from "lucide-react";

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

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { getApiErrorMessage } from "@/lib/api-error";

import { useDeliveries } from "@/features/deliveries/delivery.queries";

import { DeliveryStatusBadge } from "@/features/deliveries/components/delivery-status-badge";

interface EventDeliveriesProps {
  projectId: string;
  eventId: string;
}

const PAGE_SIZE = 10;

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "short",
  }
);

async function copyDeliveryId(deliveryId: string) {
  try {
    await navigator.clipboard.writeText(deliveryId);

    toast.success("Delivery ID copied");
  } catch {
    toast.error("Unable to copy delivery ID");
  }
}

export function EventDeliveries({
  projectId,
  eventId,
}: EventDeliveriesProps) {
  const [page, setPage] = useState(1);

  const deliveriesQuery = useDeliveries(
    projectId,
    {
      eventId,
      page,
      limit: PAGE_SIZE,
    }
  );

  const deliveries =
    deliveriesQuery.data?.deliveries ?? [];

  const pagination =
    deliveriesQuery.data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const firstItem =
    deliveries.length > 0
      ? (page - 1) * PAGE_SIZE + 1
      : 0;

  const lastItem =
    deliveries.length > 0
      ? firstItem + deliveries.length - 1
      : 0;

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Webhook className="size-5 text-primary" />

              <CardTitle>
                Associated deliveries
              </CardTitle>

              {deliveriesQuery.isSuccess && (
                <Badge variant="secondary">
                  {total}
                </Badge>
              )}
            </div>

            <CardDescription>
              Monitor webhook deliveries created
              for this event, including replays.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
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

            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-4">
        {/* Loading state */}
        {deliveriesQuery.isPending ? (
          <div className="flex min-h-48 items-center justify-center gap-2 rounded-lg border">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" />

            <span className="text-sm text-muted-foreground">
              Loading deliveries...
            </span>
          </div>
        ) : deliveriesQuery.isError ? (
          /* Error state */
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-6 text-center">
            <h3 className="font-semibold">
              Unable to load deliveries
            </h3>

            <p className="max-w-sm text-sm text-destructive">
              {getApiErrorMessage(
                deliveriesQuery.error
              )}
            </p>

            <Button
              type="button"
              variant="outline"
              disabled={deliveriesQuery.isFetching}
              onClick={() =>
                void deliveriesQuery.refetch()
              }
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </div>
        ) : deliveries.length === 0 ? (
          /* Empty state */
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center">
            <div className="rounded-full bg-muted p-4">
              <Webhook className="size-7 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">
              {total > 0
                ? "No deliveries on this page"
                : "No deliveries created"}
            </h3>

            <p className="max-w-sm text-sm text-muted-foreground">
              {total > 0
                ? "Return to the first page to view available deliveries."
                : "This event was accepted successfully, but no webhook deliveries were created for it."}
            </p>

            {total > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPage(1)}
              >
                First page
              </Button>
            )}
          </div>
        ) : (
          /* Deliveries table */
          <div className="min-w-0 overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Delivery type</TableHead>
                  <TableHead>Created at</TableHead>
                  <TableHead>Delivered at</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {deliveries.map((delivery) => (
                  <TableRow key={delivery.id}>
                    {/* Endpoint and delivery ID */}
                    <TableCell>
                      <div className="space-y-2">
                        <p
                          className="max-w-52 truncate font-medium"
                          title={delivery.endpoint.name}
                        >
                          {delivery.endpoint.name}
                        </p>

                        {delivery.endpoint.deletedAt ? (
                          <Badge variant="outline">
                            Deleted endpoint
                          </Badge>
                        ) : !delivery.endpoint.isActive ? (
                          <Badge variant="outline">
                            Inactive endpoint
                          </Badge>
                        ) : null}

                        <div className="flex items-center gap-1">
                          <code
                            className="text-xs text-muted-foreground"
                            title={delivery.id}
                          >
                            {delivery.id.slice(0, 8)}...
                          </code>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6"
                            aria-label={`Copy delivery ID ${delivery.id}`}
                            title="Copy delivery ID"
                            onClick={() =>
                              void copyDeliveryId(
                                delivery.id
                              )
                            }
                          >
                            <Copy className="size-3" />
                          </Button>
                        </div>
                      </div>
                    </TableCell>

                    {/* Delivery status */}
                    <TableCell>
                      <DeliveryStatusBadge
                        status={delivery.status}
                      />
                    </TableCell>

                    {/* Attempt count */}
                    <TableCell>
                      <span className="whitespace-nowrap text-sm tabular-nums">
                        {delivery.attemptCount}
                        {" / "}
                        {delivery.maxAttempts}
                      </span>
                    </TableCell>

                    {/* Replay information */}
                    <TableCell>
                      <Badge
                        variant={
                          delivery.replayNumber > 0
                            ? "secondary"
                            : "outline"
                        }
                      >
                        {delivery.replayNumber > 0
                          ? `Replay #${delivery.replayNumber}`
                          : "Original"}
                      </Badge>
                    </TableCell>

                    {/* Creation timestamp */}
                    <TableCell>
                      <span className="whitespace-nowrap text-sm text-muted-foreground">
                        {dateFormatter.format(
                          new Date(delivery.createdAt)
                        )}
                      </span>
                    </TableCell>

                    {/* Delivery timestamp */}
                    <TableCell>
                      <span className="whitespace-nowrap text-sm text-muted-foreground">
                        {delivery.deliveredAt
                          ? dateFormatter.format(
                              new Date(
                                delivery.deliveredAt
                              )
                            )
                          : "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/deliveries/${delivery.id}`} aria-label={`View delivery ${delivery.id}`}>
                          View delivery
                          <ArrowUpRight className="size-3.5" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination */}
        {deliveriesQuery.isSuccess && total > 0 && (
          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {firstItem}–{lastItem} of {total}{" "}
              {total === 1 ? "delivery" : "deliveries"}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  page <= 1 ||
                  deliveriesQuery.isFetching
                }
                onClick={() =>
                  setPage((current) =>
                    Math.max(1, current - 1)
                  )
                }
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>

              <span className="px-1 text-sm tabular-nums text-muted-foreground">
                {page} / {totalPages}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  page >= totalPages ||
                  page >= 10000 ||
                  deliveriesQuery.isFetching
                }
                onClick={() =>
                  setPage((current) =>
                    Math.min(
                      current + 1,
                      totalPages,
                      10000
                    )
                  )
                }
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Delivery statuses refresh automatically every
          5 seconds while this view is active.
          Endpoint information reflects its current configuration.
        </p>
      </CardContent>
    </Card>
  );
}