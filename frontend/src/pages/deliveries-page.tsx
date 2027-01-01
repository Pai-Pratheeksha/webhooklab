
import { useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  FolderKanban,
  LoaderCircle,
  RefreshCw,
  Send,
  Filter,
  X,
} from "lucide-react";

import { Link } from "react-router-dom";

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

import { useDeliveries } from "@/features/deliveries/delivery.queries";

import {
  DELIVERY_STATUSES,
  type DeliveryStatus,
} from "@/features/deliveries/delivery.types";

import { DeliveryHistoryTable } from "@/features/deliveries/components/delivery-history-table";

const PAGE_SIZE = 20;

const statusLabels: Record<DeliveryStatus, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  SUCCEEDED: "Succeeded",
  RETRYING: "Retrying",
  FAILED: "Failed",
  DEAD_LETTER: "Dead letter",
  CANCELLED: "Cancelled",
};

interface DeliveryWorkspaceProps {
  projectId: string;
  projectName: string;
}

function DeliveryWorkspace({
  projectId,
  projectName,
}: DeliveryWorkspaceProps) {
  const [page, setPage] = useState(1);

  const [status, setStatus] = useState<
    DeliveryStatus | "ALL"
  >("ALL");

  const deliveriesQuery = useDeliveries(projectId, {
    page,
    limit: PAGE_SIZE,
    status: status === "ALL" ? undefined : status,
  });

  const deliveries = deliveriesQuery.data?.deliveries ?? [];

  const pagination = deliveriesQuery.data?.pagination;

  const totalPages = pagination?.totalPages ?? 0;

  const total = pagination?.total ?? 0;

  const firstRecord =
    deliveries.length > 0
      ? (page - 1) * PAGE_SIZE + 1
      : 0;

  const lastRecord =
    deliveries.length > 0
      ? firstRecord + deliveries.length - 1
      : 0;

  function changeStatus(value: string) {
    if (value === "ALL") {
      setStatus("ALL");
      setPage(1);
      return;
    }

    const selectedStatus = DELIVERY_STATUSES.find(
      (item) => item === value
    );

    if (selectedStatus) {
      setStatus(selectedStatus);
      setPage(1);
    }
  }

  function clearFilters() {
    setStatus("ALL");
    setPage(1);
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Deliveries"
        description="Monitor webhook deliveries, execution attempts and retries."
        actions={
          <Button
            variant="outline"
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
        }
      />

      {/* Workspace summary */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Send className="size-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="wrap-break-word font-semibold">
                {projectName}
              </h2>

              <Badge variant="secondary">
                Delivery monitoring
              </Badge>
            </div>

            <p className="mt-1 text-sm text-muted-foreground">
              Track delivery outcomes and inspect
              webhook execution history.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={`size-2 rounded-full ${
                deliveriesQuery.isError
                  ? "bg-destructive"
                  : deliveriesQuery.isPending
                    ? "bg-muted-foreground"
                    : "bg-emerald-500"
              }`}
            />

            {deliveriesQuery.isError
              ? "Refresh unavailable"
              : deliveriesQuery.isPending
                ? "Connecting"
                : "Auto-refresh enabled"}
          </div>
        </div>
      </Card>

      {/* Delivery history */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>Delivery history</CardTitle>

              <CardDescription className="mt-1">
                View original and replayed deliveries
                for this project.
              </CardDescription>
            </div>

            {deliveriesQuery.data && (
              <Badge variant="secondary">
                {total.toLocaleString()}{" "}
                {status === "ALL"
                  ? "deliveries"
                  : "matching deliveries"}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="min-w-0 space-y-4">
          {/* Status filter */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full space-y-2 sm:w-56">
              <label
                htmlFor="delivery-status-filter"
                className="flex items-center gap-2 text-sm font-medium"
              >
                <Filter className="size-3.5" />
                Delivery status
              </label>

              <select
                id="delivery-status-filter"
                value={status}
                onChange={(event) =>
                  changeStatus(event.target.value)
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ALL">
                  All statuses
                </option>

                {DELIVERY_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {statusLabels[item]}
                  </option>
                ))}
              </select>
            </div>

            {status !== "ALL" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                <X className="size-4" />
                Clear filters
              </Button>
            )}
          </div>

          {/* Initial loading */}
          {deliveriesQuery.isPending ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3">
              <LoaderCircle className="size-7 animate-spin text-primary" />

              <p className="text-sm text-muted-foreground">
                Loading deliveries...
              </p>
            </div>
          ) : deliveriesQuery.isError &&
            !deliveriesQuery.data ? (
            /* Initial request failure */
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <CircleAlert className="size-9 text-destructive" />

              <h3 className="font-semibold">
                Unable to load deliveries
              </h3>

              <p className="max-w-sm text-sm text-muted-foreground">
                Something went wrong while retrieving
                delivery history. Please try again.
              </p>

              <Button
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
          ) : (
            <>
              {/* Background refresh failure */}
              {deliveriesQuery.isError && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />

                  <p className="text-muted-foreground">
                    Unable to refresh deliveries.
                    Showing the last successfully
                    loaded data.
                  </p>
                </div>
              )}

              <DeliveryHistoryTable
                deliveries={deliveries}
              />

              {/* Pagination */}
              {pagination && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-muted-foreground">
                    Showing {firstRecord}–{lastRecord} of{" "}
                    {total.toLocaleString()} deliveries
                  </p>

                  <div className="flex items-center gap-2">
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

                    <span className="whitespace-nowrap px-1 text-xs text-muted-foreground">
                      Page {page} of{" "}
                      {Math.max(1, totalPages)}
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
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
            <span>
              Delivery history refreshes every 5 seconds
              while this tab is visible.
            </span>

            <span>
              Endpoint information reflects current
              configuration.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function DeliveriesPage() {
  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Deliveries"
          description="Loading your project workspace."
        />

        <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-6">
          <LoaderCircle className="size-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            Loading project...
          </p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Deliveries"
          description="Monitor webhook delivery history."
        />

        <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-6 text-center">
          <CircleAlert className="size-10 text-destructive" />

          <h2 className="font-semibold">
            Unable to load project
          </h2>

          <p className="max-w-sm text-sm text-muted-foreground">
            {error}
          </p>

          <Button
            variant="outline"
            onClick={() => void retryProject()}
          >
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Deliveries"
          description="Monitor webhook delivery history."
        />

        <Card className="flex min-h-96 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="flex size-20 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderKanban className="size-10" />
          </div>

          <h2 className="text-xl font-semibold">
            Select a project
          </h2>

          <p className="max-w-md text-sm text-muted-foreground">
            Choose a project to monitor its webhook
            deliveries, execution attempts and retries.
          </p>

          <Button asChild>
            <Link to="/projects">
              <FolderKanban className="size-4" />
              View projects
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <DeliveryWorkspace
      key={activeProject.id}
      projectId={activeProject.id}
      projectName={activeProject.name}
    />
  );
}
