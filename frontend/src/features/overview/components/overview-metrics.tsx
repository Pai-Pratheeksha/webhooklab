import {
  Zap,
  Send,
  CircleCheck,
  CircleAlert,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { getApiErrorMessage } from "@/lib/api-error";

import {
  useProjectStatistics,
} from "../overview.queries";

const numberFormatter = new Intl.NumberFormat();

const percentageFormatter = new Intl.NumberFormat(
  undefined,
  {
    maximumFractionDigits: 2,
  }
);

interface OverviewMetricsProps {
  projectId: string;
}

export function OverviewMetrics({
  projectId,
}: OverviewMetricsProps) {
  const statisticsQuery =
    useProjectStatistics(projectId);

  const statistics = statisticsQuery.data;

  const metrics = [
    {
      label: "Total events",
      icon: Zap,
      color: "text-indigo-500",
      value: statistics
        ? numberFormatter.format(
            statistics.totalEvents
          )
        : "—",
      description: "Events accepted by the platform",
    },
    {
      label: "Total deliveries",
      icon: Send,
      color: "text-blue-500",
      value: statistics
        ? numberFormatter.format(
            statistics.totalDeliveries
          )
        : "—",
      description: "Original deliveries and replays",
    },
    {
      label: "Success rate",
      icon: CircleCheck,
      color: "text-emerald-500",
      value:
        statistics &&
        statistics.successRate !== null
          ? `${percentageFormatter.format(
              statistics.successRate
            )}%`
          : "—",
      description:
        "Among successful and failed deliveries",
    },
    {
      label: "Failed deliveries",
      icon: CircleAlert,
      color: "text-red-500",
      value: statistics
        ? numberFormatter.format(
            statistics.failedDeliveries
          )
        : "—",
      description: "Permanent failures and dead letters",
    },
  ];

  return (
    <section
      className="min-w-0 space-y-4"
      aria-label="Project statistics"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">
            Project statistics
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            Lifetime metrics for the selected project.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={statisticsQuery.isFetching}
          onClick={() =>
            void statisticsQuery.refetch()
          }
        >
          <RefreshCw
            className={`size-4 ${
              statisticsQuery.isFetching
                ? "animate-spin"
                : ""
            }`}
          />

          Refresh
        </Button>
      </div>

      {statisticsQuery.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
        >
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />

            <div className="space-y-1">
              <p className="text-sm font-medium">
                Unable to refresh project statistics
              </p>

              <p className="text-xs text-muted-foreground">
                {statistics
                  ? "Showing the last successfully loaded statistics."
                  : getApiErrorMessage(
                      statisticsQuery.error
                    )}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={statisticsQuery.isFetching}
            onClick={() =>
              void statisticsQuery.refetch()
            }
          >
            Try again
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card
            key={metric.label}
            className="min-w-0"
          >
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {metric.label}
              </CardTitle>

              <metric.icon
                className={`size-5 shrink-0 ${metric.color}`}
              />
            </CardHeader>

            <CardContent>
              {statisticsQuery.isPending ? (
                <Skeleton className="h-9 w-24" />
              ) : (
                <div className="wrap-break-word text-3xl font-semibold tracking-tight tabular-nums">
                  {metric.value}
                </div>
              )}

              <p className="mt-2 text-xs text-muted-foreground">
                {metric.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Automatically refreshes every 10 seconds.
        </span>

        {statistics && (
          <span>
            Last updated:{" "}
            {new Date(
              statistics.generatedAt
            ).toLocaleTimeString()}
          </span>
        )}
      </div>
    </section>
  );
}