import {
  CheckCircle2,
  Clock,
  LoaderCircle,
  RefreshCw,
  XCircle,
  AlertTriangle,
  Ban,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";

import type { DeliveryStatus } from "../delivery.types";

interface DeliveryStatusBadgeProps {
  status: DeliveryStatus;
}

const statusConfig = {
  PENDING: {
    label: "Pending",
    icon: Clock,
    className:
      "border-slate-500/25 bg-slate-500/10 text-slate-600 dark:text-slate-300",
  },

  PROCESSING: {
    label: "Processing",
    icon: LoaderCircle,
    className:
      "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },

  SUCCEEDED: {
    label: "Succeeded",
    icon: CheckCircle2,
    className:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },

  RETRYING: {
    label: "Retrying",
    icon: RefreshCw,
    className:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },

  FAILED: {
    label: "Failed",
    icon: XCircle,
    className:
      "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400",
  },

  DEAD_LETTER: {
    label: "Dead letter",
    icon: AlertTriangle,
    className:
      "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400",
  },

  CANCELLED: {
    label: "Cancelled",
    icon: Ban,
    className:
      "border-slate-500/25 bg-slate-500/10 text-slate-600 dark:text-slate-400",
  },
} satisfies Record<
  DeliveryStatus,
  {
    label: string;
    icon: typeof Clock;
    className: string;
  }
>;

export function DeliveryStatusBadge({
  status,
}: DeliveryStatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={`gap-1 whitespace-nowrap ${config.className}`}
    >
      <Icon
        className={`size-3 ${
          status === "PROCESSING"
            ? "animate-spin"
            : ""
        }`}
      />

      {config.label}
    </Badge>
  );
}