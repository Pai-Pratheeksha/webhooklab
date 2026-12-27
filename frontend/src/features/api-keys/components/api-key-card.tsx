
import {
  KeyRound,
  CalendarDays,
  Clock,
  Activity,
  ShieldX,
  LoaderCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import {
  getApiKeyStatus,
  type ApiKey,
  type ApiKeyStatus,
} from "../api-key.types";

interface ApiKeyCardProps {
  apiKey: ApiKey;
  isRevoking?: boolean;
  onRevoke: (apiKey: ApiKey) => void;
}

const statusConfig: Record<
  ApiKeyStatus,
  {
    label: string;
    className: string;
  }
> = {
  active: {
    label: "Active",
    className:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },

  expired: {
    label: "Expired",
    className:
      "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },

  revoked: {
    label: "Revoked",
    className:
      "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400",
  },
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ApiKeyCard({
  apiKey,
  isRevoking = false,
  onRevoke,
}: ApiKeyCardProps) {
  const status = getApiKeyStatus(apiKey);
  const config = statusConfig[status];

  return (
    <Card className="group h-full transition-colors hover:border-primary/30">
      <CardContent className="flex h-full flex-col gap-5 p-5">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <KeyRound className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <h3
              className="wrap-break-word font-semibold"
              title={apiKey.name}
            >
              {apiKey.name}
            </h3>

            <p className="mt-1 text-xs text-muted-foreground">
              Project API key
            </p>
          </div>

          <Badge
            variant="outline"
            className={config.className}
          >
            {config.label}
          </Badge>
        </div>

        {/* Masked key prefix */}
        <div className="min-w-0 rounded-lg border bg-muted/40 p-3">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">
            Key prefix
          </p>

          <code className="block break-all font-mono text-sm">
            {apiKey.keyPrefix}
            {"••••••••••••"}
          </code>
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5 shrink-0" />
              Created
            </div>

            <p className="wrap-break-word text-sm font-medium">
              {formatDate(apiKey.createdAt)}
            </p>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5 shrink-0" />
              Expires
            </div>

            <p className="wrap-break-word text-sm font-medium">
              {apiKey.expiresAt
                ? formatDate(apiKey.expiresAt)
                : "Never"}
            </p>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Activity className="size-3.5 shrink-0" />
              Last used
            </div>

            <p className="wrap-break-word text-sm font-medium">
              {apiKey.lastUsedAt
                ? formatDate(apiKey.lastUsedAt)
                : "Never used"}
            </p>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldX className="size-3.5 shrink-0" />
              Revoked
            </div>

            <p className="wrap-break-word text-sm font-medium">
              {apiKey.revokedAt
                ? formatDate(apiKey.revokedAt)
                : "—"}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto flex min-h-12 items-center justify-end border-t pt-4">
          {status === "revoked" ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldX className="size-3.5" />
              Permanently revoked
            </span>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={isRevoking}
              onClick={() => onRevoke(apiKey)}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              {isRevoking ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <ShieldX className="size-4" />
              )}

              {isRevoking
                ? "Revoking..."
                : "Revoke key"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
