
import { useLayoutEffect, useRef, useState } from "react";

import {
  CircleAlert,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";

import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { api } from "@/lib/api";

import { Button } from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { deliveryKeys } from "../delivery.queries";
import { eventKeys } from "@/features/events/event.queries";

import type { ApiResponse } from "@/features/auth/auth.types";
import type { Delivery } from "../delivery.types";

interface ReplayDeliveryDialogProps {
  delivery: Delivery;
  disabled?: boolean;
}

interface ReplayResponse {
  originalDeliveryId: string;

  delivery: Pick<
    Delivery,
    | "id"
    | "projectId"
    | "eventId"
    | "endpointId"
    | "status"
    | "replayNumber"
    | "attemptCount"
    | "maxAttempts"
    | "nextAttemptAt"
    | "createdAt"
  >;
}

function getReplayError(error: unknown) {
  if (!isAxiosError(error)) {
    return "Unable to replay this delivery.";
  }

  const code = error.response?.data?.error?.code;

  switch (code) {
    case "DELIVERY_NOT_REPLAYABLE":
      return "Only failed or dead-letter deliveries can be replayed.";

    case "ENDPOINT_NOT_ACTIVE":
      return "Activate the destination endpoint before replaying this delivery.";

    case "DELIVERY_REPLAY_CONFLICT":
      return "A newer delivery already exists in this replay chain. Open the latest delivery from the delivery history.";

    case "DELIVERY_NOT_FOUND":
    case "PROJECT_NOT_FOUND":
      return "This delivery is unavailable in the selected project.";
  }

  if (
    !error.response ||
    error.response.status >= 500
  ) {
    return "The replay outcome could not be confirmed. Refresh the delivery history before trying again.";
  }

  if (error.response.status === 429) {
    return "Too many requests. Please try again later.";
  }

  return "Unable to replay this delivery. Please refresh and try again.";
}

export function ReplayDeliveryDialog({
  delivery,
  disabled = false,
}: ReplayDeliveryDialogProps) {
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [requiresReview, setRequiresReview] =
    useState(false);

  const submittingRef = useRef(false);

  const mountedRef = useRef(false);

  useLayoutEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const replayable =
    delivery.status === "FAILED" ||
    delivery.status === "DEAD_LETTER";

  const endpointAvailable =
    delivery.endpoint.isActive &&
    delivery.endpoint.deletedAt === null;

  const canReplay =
    replayable &&
    endpointAvailable &&
    !disabled;

  async function handleReplay() {
    if (
      !canReplay ||
      submittingRef.current ||
      requiresReview
    ) {
      return;
    }

    submittingRef.current = true;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await api.post<
        ApiResponse<ReplayResponse>
      >(
        `/projects/${delivery.projectId}/deliveries/${delivery.id}/replay`
      );

      const replay = response.data.data.delivery;

      void queryClient.invalidateQueries({
        queryKey: deliveryKeys.project(
          delivery.projectId
        ),
      });

      void queryClient.invalidateQueries({
        queryKey: eventKeys.project(
          delivery.projectId
        ),
      });

      if (!mountedRef.current) {
        return;
      }

      toast.success("Delivery replay queued", {
        description: `Replay #${replay.replayNumber} has been created.`,
      });

      setOpen(false);

      navigate(`/deliveries/${replay.id}`);
    } catch (error) {
      void queryClient.invalidateQueries({
        queryKey: deliveryKeys.project(
          delivery.projectId
        ),
      });

      void queryClient.invalidateQueries({
        queryKey: eventKeys.project(
          delivery.projectId
        ),
      });

      if (!mountedRef.current) {
        return;
      }

      setError(getReplayError(error));

      if (
        isAxiosError(error) &&
        (
          !error.response ||
          error.response.status >= 500 ||
          error.response.status === 409
        )
      ) {
        setRequiresReview(true);
      }
    } finally {
      submittingRef.current = false;

      if (mountedRef.current) {
        setIsSubmitting(false);
      }
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (submittingRef.current) {
      return;
    }

    setOpen(nextOpen);

    if (!nextOpen && !requiresReview) {
      setError(null);
    }
  }

  if (!replayable) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogTrigger asChild>
        <Button
          disabled={!canReplay}
          title={
            !endpointAvailable
              ? "Destination endpoint is inactive or deleted"
              : undefined
          }
        >
          <RotateCcw className="size-4" />

          Replay delivery
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="size-5 text-primary" />

            Replay webhook delivery
          </DialogTitle>

          <DialogDescription>
            Create a new delivery using the original
            event and destination endpoint.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4">
          <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Event type
              </p>

              <p className="break-all font-mono text-sm font-medium">
                {delivery.event.type}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Destination endpoint
              </p>

              <p className="wrap-break-word text-sm font-medium">
                {delivery.endpoint.name}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  New delivery
                </p>

                <p className="text-sm font-medium">
                  Replay #{delivery.replayNumber + 1}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  Attempt budget
                </p>

                <p className="text-sm font-medium">
                  0 / {delivery.maxAttempts}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />

            <div className="space-y-1">
              <p className="text-sm font-medium">
                This will resend the webhook
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                A replay may trigger duplicate actions
                at the destination. Ensure the receiving
                application can safely process the event
                again. The original delivery history
                will be preserved.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          {requiresReview ? (
            <Button
              variant="outline"
              onClick={() =>
                navigate("/deliveries")
              }
            >
              View delivery history
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={() =>
                  handleOpenChange(false)
                }
              >
                Cancel
              </Button>

              <Button
                disabled={
                  isSubmitting || !canReplay
                }
                onClick={() =>
                  void handleReplay()
                }
              >
                {isSubmitting ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <RotateCcw className="size-4" />
                )}

                {isSubmitting
                  ? "Queuing replay..."
                  : "Confirm replay"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
