import { useState } from "react";

import {
  ChevronLeft,
  ChevronRight,
  Filter,
  LoaderCircle,
  Radio,
  RefreshCw,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { getApiErrorMessage } from "@/lib/api-error";

import { useEvents } from "../event.queries";
import { EventHistoryTable } from "./event-history-table";

interface EventHistoryProps {
  projectId: string;
  onPublish: () => void;
}

const PAGE_SIZE = 10;

const EVENT_TYPE_PATTERN =
  /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/;

export function EventHistory({
  projectId,
  onPublish,
}: EventHistoryProps) {
  const [page, setPage] = useState(1);

  const [filterInput, setFilterInput] = useState("");
  const [appliedType, setAppliedType] = useState("");

  const [filterError, setFilterError] =
    useState<string | null>(null);

  const eventsQuery = useEvents(
    projectId,
    page,
    PAGE_SIZE,
    appliedType || undefined
  );

  const events = eventsQuery.data?.events ?? [];
  const pagination = eventsQuery.data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const firstItem =
    events.length > 0
      ? (page - 1) * PAGE_SIZE + 1
      : 0;

  const lastItem =
    events.length > 0
      ? firstItem + events.length - 1
      : 0;

  function applyFilter() {
    const value = filterInput.trim();

    if (
      value &&
      (
        value.length > 150 ||
        !EVENT_TYPE_PATTERN.test(value)
      )
    ) {
      setFilterError(
        "Enter a valid event type, such as order.created."
      );

      return;
    }

    setFilterError(null);
    setAppliedType(value);
    setFilterInput(value);
    setPage(1);
  }

  function clearFilter() {
    setFilterInput("");
    setAppliedType("");
    setFilterError(null);
    setPage(1);
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Event history</CardTitle>

            <CardDescription>
              Inspect events received by your project
              and their associated deliveries.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={eventsQuery.isFetching}
            onClick={() => void eventsQuery.refetch()}
          >
            <RefreshCw
              className={`size-4 ${
                eventsQuery.isFetching
                  ? "animate-spin"
                  : ""
              }`}
            />

            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-5">
        {/* Event type filter */}
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            applyFilter();
          }}
        >
          <Label htmlFor="event-type-filter">
            Filter by event type
          </Label>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="event-type-filter"
              value={filterInput}
              maxLength={150}
              placeholder="e.g. order.created"
              className="sm:max-w-sm"
              aria-invalid={Boolean(filterError)}
              aria-describedby={
                filterError
                  ? "event-filter-error"
                  : "event-filter-help"
              }
              onChange={(event) => {
                setFilterInput(event.target.value);
                setFilterError(null);
              }}
            />

            <Button
              type="submit"
              variant="outline"
            >
              <Filter className="size-4" />
              Apply filter
            </Button>

            {(filterInput || appliedType) && (
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilter}
              >
                <X className="size-4" />
                Clear
              </Button>
            )}
          </div>

          {filterError ? (
            <p
              id="event-filter-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {filterError}
            </p>
          ) : (
            <p
              id="event-filter-help"
              className="text-xs text-muted-foreground"
            >
              Event types are matched exactly
              and are case-sensitive.
            </p>
          )}
        </form>

        {/* Active filter */}
        {appliedType && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              Active filter:
            </span>

            <span className="max-w-full break-all rounded-md bg-primary/10 px-2 py-1 font-mono text-xs text-primary">
              {appliedType}
            </span>
          </div>
        )}

        {/* Loading state */}
        {eventsQuery.isPending ? (
          <div className="flex min-h-64 items-center justify-center gap-2 rounded-lg border">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" />

            <span className="text-sm text-muted-foreground">
              Loading events...
            </span>
          </div>
        ) : eventsQuery.isError ? (
          /* Error state */
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border p-6 text-center">
            <h3 className="font-semibold">
              Unable to load events
            </h3>

            <p className="max-w-sm text-sm text-destructive">
              {getApiErrorMessage(eventsQuery.error)}
            </p>

            <Button
              type="button"
              variant="outline"
              disabled={eventsQuery.isFetching}
              onClick={() => void eventsQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </div>
        ) : events.length === 0 ? (
          /* Empty state */
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center">
            <div className="rounded-full bg-muted p-4">
              <Radio className="size-7 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">
              {total > 0
                ? "No events on this page"
                : appliedType
                  ? "No matching events"
                  : "No events yet"}
            </h3>

            <p className="max-w-sm text-sm text-muted-foreground">
              {total > 0
                ? "Return to the first page to view available events."
                : appliedType
                  ? "No events match the selected event type. Try another type or clear the filter."
                  : "Publish your first event to start building your event history."}
            </p>

            {total > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPage(1)}
              >
                First page
              </Button>
            ) : appliedType ? (
              <Button
                type="button"
                variant="outline"
                onClick={clearFilter}
              >
                Clear filter
              </Button>
            ) : (
              <Button
                type="button"
                onClick={onPublish}
              >
                Publish event
              </Button>
            )}
          </div>
        ) : (
          /* Event history table */
          <EventHistoryTable events={events} />
        )}

        {/* Pagination */}
        {eventsQuery.isSuccess && total > 0 && (
          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {firstItem}–{lastItem} of {total}{" "}
              {total === 1 ? "event" : "events"}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  page <= 1 ||
                  eventsQuery.isFetching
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
                  eventsQuery.isFetching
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
          Event history refreshes automatically every
          15 seconds while this view is active.
          Delivery counts include replayed deliveries.
        </p>
      </CardContent>
    </Card>
  );
}