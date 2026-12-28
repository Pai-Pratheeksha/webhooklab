import {
  ArrowUpRight,
  Copy,
  Radio,
} from "lucide-react";

import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type {
  EventSummary,
} from "../event.types";

interface EventHistoryTableProps {
  events: EventSummary[];
}

const dateFormatter = new Intl.DateTimeFormat(
  undefined,
  {
    dateStyle: "medium",
    timeStyle: "short",
  }
);

async function copyEventId(eventId: string) {
  try {
    await navigator.clipboard.writeText(eventId);

    toast.success("Event ID copied");
  } catch {
    toast.error("Unable to copy event ID");
  }
}

export function EventHistoryTable({
  events,
}: EventHistoryTableProps) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead>Event</TableHead>

            <TableHead>Deliveries</TableHead>

            <TableHead>Created at</TableHead>

            <TableHead className="text-right">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {events.map((event) => (
            <TableRow key={event.id}>
              {/* Event type and ID */}
              <TableCell>
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2">
                    <Radio className="size-4 text-primary" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <Link
                      to={`/events/${event.id}`}
                      className="block max-w-60 truncate text-sm font-medium hover:text-primary hover:underline"
                      title={event.type}
                    >
                      {event.type}
                    </Link>

                    <div className="flex items-center gap-1">
                      <span
                        className="font-mono text-xs text-muted-foreground"
                        title={event.id}
                      >
                        {event.id.slice(0, 8)}...
                      </span>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-6"
                        aria-label={`Copy event ID ${event.id}`}
                        title="Copy event ID"
                        onClick={() =>
                          void copyEventId(event.id)
                        }
                      >
                        <Copy className="size-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </TableCell>

              {/* Delivery count */}
              <TableCell>
                <Badge
                  variant={
                    event._count.deliveries > 0
                      ? "secondary"
                      : "outline"
                  }
                  className="tabular-nums"
                >
                  {event._count.deliveries}
                </Badge>
              </TableCell>

              {/* Creation timestamp */}
              <TableCell>
                <span className="whitespace-nowrap text-sm text-muted-foreground">
                  {dateFormatter.format(
                    new Date(event.createdAt)
                  )}
                </span>
              </TableCell>

              {/* Details navigation */}
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                >
                  <Link to={`/events/${event.id}`}>
                    View details

                    <ArrowUpRight className="size-4" />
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