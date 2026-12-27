
import { useRef, useState } from "react";

import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Send,
} from "lucide-react";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { publishEvent } from "../event.api";
import { getEventErrorMessage } from "../event-error";

import {
  DEFAULT_EVENT_PAYLOAD,
  parseEventPayload,
  publishEventFormSchema,
  type PublishEventFormValues,
} from "../event.schema";

import type { PublishEventResponse } from "../event.types";

import { JsonPayloadEditor } from "./json-payload-editor";

interface PublishEventFormProps {
  projectName: string;
  onPublished: (result: PublishEventResponse) => void;
  onPublishStart?: () => void;
}

const defaultValues: PublishEventFormValues = {
  apiKey: "",
  type: "",
  idempotencyKey: "",
  payload: DEFAULT_EVENT_PAYLOAD,
};

export function PublishEventForm({
  projectName,
  onPublished,
  onPublishStart,
}: PublishEventFormProps) {
  const [showApiKey, setShowApiKey] = useState(false);

  const [serverError, setServerError] =
    useState<string | null>(null);

  const submittingRef = useRef(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PublishEventFormValues>({
    resolver: zodResolver(publishEventFormSchema),
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  async function onSubmit(
    values: PublishEventFormValues
  ) {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;

    setServerError(null);
    setShowApiKey(false);

    try {
      onPublishStart?.();

      const result = await publishEvent({
        apiKey: values.apiKey,

        idempotencyKey:
          values.idempotencyKey || undefined,

        input: {
          type: values.type,
          payload: parseEventPayload(values.payload),
        },
      });

      setValue("apiKey", "", {
        shouldValidate: false,
      });

      onPublished(result);

      if (result.duplicate) {
        toast.info("Existing event returned", {
          description:
            "No additional deliveries were created.",
        });
      } else {
        toast.success("Event accepted successfully");
      }
    } catch (error) {
      const message = getEventErrorMessage(error);

      setServerError(message);

      toast.error("Event publishing failed");
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="size-5" />
          Publish event
        </CardTitle>

        <CardDescription>
          Submit an event using the WebhookLab ingestion API.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          className="space-y-6"
          noValidate
        >
          {/* API key */}
          <div className="space-y-2">
            <Label htmlFor="publish-api-key">
              <KeyRound className="size-4" />
              API key
            </Label>

            <div className="relative">
              <Input
                id="publish-api-key"
                type={showApiKey ? "text" : "password"}
                placeholder="whl_..."
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.apiKey)}
                aria-describedby="publish-api-key-help"
                className="pr-12 font-mono"
                {...register("apiKey")}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isSubmitting}
                aria-label={
                  showApiKey
                    ? "Hide API key"
                    : "Reveal API key"
                }
                onClick={() =>
                  setShowApiKey((previous) => !previous)
                }
                className="absolute right-1 top-1/2 size-7 -translate-y-1/2"
              >
                {showApiKey ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </Button>
            </div>

            {errors.apiKey && (
              <p className="text-sm text-destructive">
                {errors.apiKey.message}
              </p>
            )}

            <p
              id="publish-api-key-help"
              className="text-xs text-muted-foreground"
            >
              Enter an active WebhookLab API key.
              Your key is not saved by this form.
            </p>
          </div>

          {/* Project destination warning */}
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />

            <div className="space-y-1">
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                API key determines the destination project
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Events are published to the project
                associated with the entered API key,
                regardless of the currently selected
                project ({projectName}). Make sure you
                use the intended project's API key.
              </p>
            </div>
          </div>

          {/* Event type */}
          <div className="space-y-2">
            <Label htmlFor="publish-event-type">
              Event type
            </Label>

            <Input
              id="publish-event-type"
              placeholder="order.created"
              autoComplete="off"
              spellCheck={false}
              disabled={isSubmitting}
              maxLength={150}
              aria-invalid={Boolean(errors.type)}
              {...register("type")}
            />

            {errors.type && (
              <p className="text-sm text-destructive">
                {errors.type.message}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Endpoints subscribed to this event type
              will receive a webhook delivery.
            </p>
          </div>

          {/* Idempotency key */}
          <div className="space-y-2">
            <Label htmlFor="publish-idempotency-key">
              Idempotency key
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>

            <Input
              id="publish-idempotency-key"
              placeholder="order-1001-created"
              autoComplete="off"
              spellCheck={false}
              maxLength={255}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.idempotencyKey)}
              {...register("idempotencyKey")}
            />

            {errors.idempotencyKey && (
              <p className="text-sm text-destructive">
                {errors.idempotencyKey.message}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Reuse the same key with identical event
              content to prevent duplicate events when
              retrying a request.
            </p>
          </div>

          {/* JSON payload */}
          <Controller
            name="payload"
            control={control}
            render={({ field, fieldState }) => (
              <JsonPayloadEditor
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={isSubmitting}
                error={fieldState.error?.message}
              />
            )}
          />

          {/* Server error */}
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>{serverError}</p>
            </div>
          )}

          {/* Submit */}
          <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Events are processed asynchronously.
            </p>

            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <Send className="size-4" />
                  Publish event
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
