
import {
  ArrowRight,
  Copy,
  Inbox,
} from "lucide-react";

import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { DeliveryStatusBadge } from "./delivery-status-badge";

import type { Delivery } from "../delivery.types";

interface DeliveryHistoryTableProps {
  deliveries: Delivery[];
}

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

export function DeliveryHistoryTable({
  deliveries,
}: DeliveryHistoryTableProps) {
  if (deliveries.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="rounded-full bg-muted p-4">
          <Inbox className="size-7 text-muted-foreground" />
        </div>

        <h3 className="font-semibold">
          No deliveries found
        </h3>

        <p className="max-w-sm text-sm text-muted-foreground">
          No webhook deliveries match the current
          selection. Try changing the filters or
          publishing an event.
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <Table className="min-w-262.5">
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead>Delivery ID</TableHead>

            <TableHead>Event type</TableHead>

            <TableHead>Endpoint</TableHead>

            <TableHead>Status</TableHead>

            <TableHead>Attempts</TableHead>

            <TableHead>Type</TableHead>

            <TableHead>Created at</TableHead>

            <TableHead className="text-right">
              Details
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {deliveries.map((delivery) => (
            <TableRow key={delivery.id}>
              {/* Delivery identifier */}
              <TableCell>
                <div className="flex items-center gap-1">
                  <Link
                    to={`/deliveries/${delivery.id}`}
                    title={delivery.id}
                    className="font-mono text-xs font-medium text-primary hover:underline"
                  >
                    {delivery.id.slice(0, 8)}...
                  </Link>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0"
                    aria-label={`Copy delivery ID ${delivery.id}`}
                    onClick={() =>
                      void copyDeliveryId(delivery.id)
                    }
                  >
                    <Copy className="size-3.5" />
                  </Button>
                </div>
              </TableCell>

              {/* Associated event */}
              <TableCell>
                <Link
                  to={`/events/${delivery.eventId}`}
                  title={delivery.event.type}
                  className="block max-w-48 truncate font-mono text-xs hover:text-primary hover:underline"
                >
                  {delivery.event.type}
                </Link>
              </TableCell>

              {/* Destination endpoint */}
              <TableCell>
                <div className="max-w-44 space-y-1">
                  <p
                    className="truncate text-sm font-medium"
                    title={delivery.endpoint.name}
                  >
                    {delivery.endpoint.name}
                  </p>

                  {delivery.endpoint.deletedAt ? (
                    <p className="text-xs text-destructive">
                      Deleted endpoint
                    </p>
                  ) : !delivery.endpoint.isActive ? (
                    <p className="text-xs text-muted-foreground">
                      Inactive endpoint
                    </p>
                  ) : null}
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
                <span className="text-sm tabular-nums">
                  {delivery.attemptCount}
                  <span className="text-muted-foreground">
                    {" / "}
                    {delivery.maxAttempts}
                  </span>
                </span>
              </TableCell>

              {/* Original or replayed delivery */}
              <TableCell>
                {delivery.replayNumber === 0 ? (
                  <Badge variant="secondary">
                    Original
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-blue-500/30 text-blue-600 dark:text-blue-400"
                  >
                    Replay #{delivery.replayNumber}
                  </Badge>
                )}
              </TableCell>

              {/* Creation timestamp */}
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {dateFormatter.format(
                  new Date(delivery.createdAt)
                )}
              </TableCell>

              {/* Details navigation */}
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                >
                  <Link
                    to={`/deliveries/${delivery.id}`}
                    aria-label={`View delivery ${delivery.id}`}
                  >
                    View
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
