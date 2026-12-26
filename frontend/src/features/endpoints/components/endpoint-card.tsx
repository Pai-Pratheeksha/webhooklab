
import {
  Webhook,
  EllipsisVertical,
  Pencil,
  Trash2,
  Power,
  PowerOff,
  CalendarDays,
  LoaderCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Endpoint } from "../endpoint.types";

interface EndpointCardProps {
  endpoint: Endpoint;
  isUpdating?: boolean;
  onEdit: (endpoint: Endpoint) => void;
  onDelete: (endpoint: Endpoint) => void;
  onToggle: (endpoint: Endpoint) => void;
}

export function EndpointCard({
  endpoint,
  isUpdating = false,
  onEdit,
  onDelete,
  onToggle,
}: EndpointCardProps) {
  const visibleEventTypes = endpoint.eventTypes.slice(0, 5);

  const remainingEventTypes =
    endpoint.eventTypes.length - visibleEventTypes.length;

  const createdDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(new Date(endpoint.createdAt));

  return (
    <Card className="min-w-0 transition-colors hover:border-primary/30">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Webhook className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="wrap-break-word font-semibold">
                {endpoint.name}
              </h3>

              <Badge
                variant="outline"
                className={
                  endpoint.isActive
                    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                }
              >
                <span
                  className={`mr-1 size-1.5 rounded-full ${
                    endpoint.isActive
                      ? "bg-emerald-500"
                      : "bg-muted-foreground"
                  }`}
                />

                {endpoint.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>

            <p
              className="mt-2 wrap-break-word text-xs text-muted-foreground"
              title={endpoint.url}
            >
              {endpoint.url}
            </p>
          </div>

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                disabled={isUpdating}
                aria-label={`Actions for ${endpoint.name}`}
                className="shrink-0"
              >
                {isUpdating ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <EllipsisVertical className="size-4" />
                )}
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onSelect={() => onEdit(endpoint)}
              >
                <Pencil className="size-4" />
                Edit endpoint
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => onToggle(endpoint)}
              >
                {endpoint.isActive ? (
                  <>
                    <PowerOff className="size-4" />
                    Deactivate
                  </>
                ) : (
                  <>
                    <Power className="size-4" />
                    Activate
                  </>
                )}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => onDelete(endpoint)}
              >
                <Trash2 className="size-4" />
                Delete endpoint
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground">
            Event subscriptions
          </p>

          <div className="flex flex-wrap gap-1.5">
            {endpoint.eventTypes.length === 0 ? (
              <Badge variant="secondary">
                All events
              </Badge>
            ) : (
              <>
                {visibleEventTypes.map((eventType) => (
                  <Badge
                    key={eventType}
                    variant="outline"
                    className="max-w-full whitespace-normal wrap-break-word font-mono text-xs"
                  >
                    {eventType}
                  </Badge>
                ))}

                {remainingEventTypes > 0 && (
                  <Badge variant="secondary">
                    +{remainingEventTypes} more
                  </Badge>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0" />
            Created {createdDate}
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={isUpdating}
            onClick={() => onEdit(endpoint)}
          >
            <Pencil className="size-3.5" />
            Edit
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
