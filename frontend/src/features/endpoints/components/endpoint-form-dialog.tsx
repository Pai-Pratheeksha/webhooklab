
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  LoaderCircle,
  Webhook,
  CircleAlert,
  Info,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { getApiErrorMessage } from "@/lib/api-error";

import {
  endpointFormSchema,
  type EndpointFormValues,
} from "../endpoint.schema";

import {
  useCreateEndpoint,
  useUpdateEndpoint,
} from "../endpoint.queries";

import type {
  Endpoint,
  CreatedEndpoint,
  UpdateEndpointInput,
} from "../endpoint.types";

import { EventTypesInput } from "./event-types-input";

interface EndpointFormDialogProps {
  projectId: string;
  endpoint?: Endpoint;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (endpoint: CreatedEndpoint) => void;
  onUpdated: () => void;
}

export function EndpointFormDialog({
  projectId,
  endpoint,
  open,
  onOpenChange,
  onCreated,
  onUpdated,
}: EndpointFormDialogProps) {
  const isEditing = Boolean(endpoint);

  const [serverError, setServerError] =
    useState<string | null>(null);

  const [eventDraft, setEventDraft] = useState("");

  const createMutation = useCreateEndpoint();
  const updateMutation = useUpdateEndpoint();

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<EndpointFormValues>({
    resolver: zodResolver(endpointFormSchema),
    defaultValues: {
      name: endpoint?.name ?? "",
      url: endpoint?.url ?? "",
      eventTypes: endpoint?.eventTypes ?? [],
      isActive: endpoint?.isActive ?? true,
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) return;

    if (!nextOpen) {
      createMutation.reset();
      updateMutation.reset();
      setServerError(null);
    }

    onOpenChange(nextOpen);
  }

  async function onSubmit(values: EndpointFormValues) {
    setServerError(null);

    if (eventDraft.trim()) {
      setError("eventTypes", {
        type: "manual",
        message:
          "Add or clear the typed event type before continuing.",
      });

      return;
    }

    try {
      if (endpoint) {
        const input: UpdateEndpointInput = {};

        if (values.name !== endpoint.name) {
          input.name = values.name;
        }

        if (values.url !== endpoint.url) {
          input.url = values.url;
        }

        if (values.isActive !== endpoint.isActive) {
          input.isActive = values.isActive;
        }

        if (
          JSON.stringify(values.eventTypes) !==
          JSON.stringify(endpoint.eventTypes)
        ) {
          input.eventTypes = values.eventTypes;
        }

        if (Object.keys(input).length === 0) {
          toast.info("No changes to save");
          return;
        }

        await updateMutation.mutateAsync({
          projectId,
          endpointId: endpoint.id,
          input,
        });

        toast.success("Endpoint updated successfully");

        updateMutation.reset();
        onUpdated();
        onOpenChange(false);
      } else {
        const createdEndpoint =
          await createMutation.mutateAsync({
            projectId,
            input: values,
          });

        createMutation.reset();

        toast.success("Endpoint created successfully");

        onOpenChange(false);
        onCreated(createdEndpoint);
      }
    } catch (error) {
      setServerError(getApiErrorMessage(error));

      createMutation.reset();
      updateMutation.reset();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (isPending) event.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Webhook className="size-5" />
          </div>

          <DialogTitle>
            {isEditing
              ? "Edit endpoint"
              : "Create endpoint"}
          </DialogTitle>

          <DialogDescription>
            {isEditing
              ? "Update your webhook destination and event subscriptions."
              : "Register a destination to receive webhook events from this project."}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
        >
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />

              <span>{serverError}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="endpoint-name">
              Endpoint name
            </Label>

            <Input
              id="endpoint-name"
              placeholder="e.g. Order Service"
              maxLength={100}
              disabled={isPending}
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />

            {errors.name && (
              <p className="text-xs text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="endpoint-url">
              Destination URL
            </Label>

            <Input
              id="endpoint-url"
              type="url"
              placeholder="https://example.com/webhooks"
              maxLength={2048}
              disabled={isPending}
              aria-invalid={Boolean(errors.url)}
              {...register("url")}
            />

            {errors.url ? (
              <p className="text-xs text-destructive">
                {errors.url.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                A publicly accessible HTTPS destination is required.
              </p>
            )}

            {isEditing && (
              <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />

                <span>
                  Endpoints with delivery history cannot
                  change their destination URL. Create a
                  new endpoint instead.
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Event subscriptions</Label>

            <p className="text-xs text-muted-foreground">
              Select specific event types or leave empty
              to subscribe to all events.
            </p>

            <Controller
              name="eventTypes"
              control={control}
              render={({ field }) => (
                <EventTypesInput
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    clearErrors("eventTypes");
                  }}
                  onDraftChange={(draft) => {
                    setEventDraft(draft);
                    clearErrors("eventTypes");
                  }}
                  disabled={isPending}
                />
              )}
            />

            {errors.eventTypes?.message && (
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.eventTypes.message}
              </p>
            )}
          </div>

          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
                <div className="space-y-1">
                  <Label htmlFor="endpoint-active">
                    Active endpoint
                  </Label>

                  <p className="text-xs text-muted-foreground">
                    Allow this endpoint to receive new
                    webhook deliveries.
                  </p>
                </div>

                <button
                  id="endpoint-active"
                  type="button"
                  role="switch"
                  aria-checked={field.value}
                  disabled={isPending}
                  onClick={() =>
                    field.onChange(!field.value)
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 ${
                    field.value
                      ? "bg-primary"
                      : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${
                      field.value
                        ? "translate-x-5"
                        : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            )}
          />

          {!isEditing && (
            <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />

              <span>
                A unique signing secret will be generated
                automatically and displayed only once
                after creation.
              </span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={
                isPending ||
                (isEditing && !isDirty)
              }
            >
              {isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}

              {isPending
                ? isEditing
                  ? "Saving..."
                  : "Creating..."
                : isEditing
                  ? "Save changes"
                  : "Create endpoint"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
