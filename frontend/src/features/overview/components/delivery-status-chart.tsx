import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import {
  Activity,
  CircleAlert,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import type {
  DeliveryStatus,
} from "@/features/deliveries/delivery.types";

import {
  useProjectStatistics,
} from "../overview.queries";

const statusConfig: {
  status: DeliveryStatus;
  label: string;
  color: string;
}[] = [
  {
    status: "SUCCEEDED",
    label: "Succeeded",
    color: "#10b981",
  },
  {
    status: "FAILED",
    label: "Failed",
    color: "#ef4444",
  },
  {
    status: "DEAD_LETTER",
    label: "Dead letter",
    color: "#a855f7",
  },
  {
    status: "PENDING",
    label: "Pending",
    color: "#64748b",
  },
  {
    status: "PROCESSING",
    label: "Processing",
    color: "#3b82f6",
  },
  {
    status: "RETRYING",
    label: "Retrying",
    color: "#f59e0b",
  },
  {
    status: "CANCELLED",
    label: "Cancelled",
    color: "#94a3b8",
  },
];

const numberFormatter = new Intl.NumberFormat();

interface DeliveryStatusChartProps {
  projectId: string;
}

export function DeliveryStatusChart({
  projectId,
}: DeliveryStatusChartProps) {
  const statisticsQuery =
    useProjectStatistics(projectId);

  const statistics = statisticsQuery.data;

  const total = statistics?.totalDeliveries ?? 0;

  const chartData = statusConfig.map((item) => ({
    ...item,
    name: item.label,
    value:
      statistics?.deliveryStatusCounts[item.status] ??
      0,
  }));

  const visibleData = chartData.filter(
    (item) => item.value > 0
  );

  return (
    <Card className="min-w-0 xl:col-span-2">
      <CardHeader>
        <CardTitle>
          Delivery status distribution
        </CardTitle>

        <CardDescription>
          Lifetime delivery outcomes for this project.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {statisticsQuery.isPending ? (
          <div className="flex min-h-64 flex-wrap items-center justify-center gap-8">
            <Skeleton className="size-48 rounded-full" />

            <div className="min-w-32 flex-1 space-y-4">
              {statusConfig.map((item) => (
                <Skeleton
                  key={item.status}
                  className="h-4 w-full"
                />
              ))}
            </div>
          </div>
        ) : !statistics ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
            <CircleAlert className="size-9 text-destructive" />

            <p className="text-sm font-medium">
              Unable to load delivery statistics
            </p>

            <Button
              variant="outline"
              size="sm"
              disabled={statisticsQuery.isFetching}
              onClick={() =>
                void statisticsQuery.refetch()
              }
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {statisticsQuery.isError && (
              <p
                role="alert"
                className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400"
              >
                Showing previously loaded statistics.
                Refresh to retrieve the latest data.
              </p>
            )}

            {total === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-6 text-center">
                <Activity className="mb-4 size-9 text-muted-foreground" />

                <p className="text-sm font-medium">
                  No deliveries yet
                </p>

                <p className="mt-2 max-w-xs text-xs text-muted-foreground">
                  Delivery statistics will appear here
                  after events generate webhook deliveries.
                </p>
              </div>
            ) : (
              <div className="grid items-center gap-6 sm:grid-cols-2">
                <div className="relative h-64 min-w-0">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={visibleData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="62%"
                        outerRadius="88%"
                        paddingAngle={
                          visibleData.length > 1
                            ? 2
                            : 0
                        }
                        stroke="none"
                        isAnimationActive={false}
                      >
                        {visibleData.map((item) => (
                          <Cell
                            key={item.status}
                            fill={item.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--card)",
                          borderColor: "var(--border)",
                          borderRadius: "8px",
                          color: "var(--card-foreground)",
                          fontSize: "12px",
                        }}
                        itemStyle={{
                          color: "var(--card-foreground)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-semibold tracking-tight tabular-nums">
                      {numberFormatter.format(total)}
                    </span>

                    <span className="text-xs text-muted-foreground">
                      Deliveries
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-3">
                  {chartData.map((item) => {
                    const percentage =
                      (item.value / total) * 100;

                    return (
                      <div
                        key={item.status}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: item.color,
                            }}
                          />

                          <span className="text-xs text-muted-foreground">
                            {item.label}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-medium tabular-nums">
                            {numberFormatter.format(
                              item.value
                            )}
                          </span>

                          <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
                            {percentage.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}