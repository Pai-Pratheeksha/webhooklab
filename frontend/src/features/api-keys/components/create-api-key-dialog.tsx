
import { useState } from "react";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  KeyRound,
  ShieldCheck,
  LoaderCircle,
  CircleAlert,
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
  apiKeyFormSchema,
  resolveApiKeyExpiration,
  type ApiKeyFormValues,
} from "../api-key.schema";

import { useCreateApiKey } from "../api-key.queries";

import type { CreatedApiKey } from "../api-key.types";

interface CreateApiKeyDialogProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (apiKey: CreatedApiKey) => void;
}

const expirationOptions = [
  {
    value: "never",
    label: "Never expires",
    description: "Valid until manually revoked.",
  },
  {
    value: "7-days",
    label: "7 days",
    description: "Short-term testing and development.",
  },
  {
    value: "30-days",
    label: "30 days",
    description: "Temporary integrations.",
  },
  {
    value: "90-days",
    label: "90 days",
    description: "Longer-running integrations.",
  },
  {
    value: "custom",
    label: "Custom expiration",
    description: "Choose a specific date and time.",
  },
] as const;

const defaultValues: ApiKeyFormValues = {
  name: "",
  expiration: "never",
  customExpiration: "",
};

export function CreateApiKeyDialog({
  projectId,
  open,
  onOpenChange,
  onCreated,
}: CreateApiKeyDialogProps) {
  const [serverError, setServerError] =
    useState<string | null>(null);

  const createMutation = useCreateApiKey();

  const form = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeyFormSchema),
    defaultValues,
  });

  const expiration = useWatch({
    control: form.control,
    name: "expiration",
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = form;

  const isPending =
    isSubmitting || createMutation.isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) {
      return;
    }

    if (!nextOpen) {
      reset(defaultValues);
      setServerError(null);
      createMutation.reset();
    }

    onOpenChange(nextOpen);
  }

  async function onSubmit(values: ApiKeyFormValues) {
    setServerError(null);

    try {
      const expiresAt =
        resolveApiKeyExpiration(values);

      const apiKey = await createMutation.mutateAsync({
        projectId,
        input: {
          name: values.name,
          ...(expiresAt ? { expiresAt } : {}),
        },
      });

      // Release sensitive mutation response data.
      createMutation.reset();

      reset(defaultValues);

      toast.success("API key created successfully");

      // Transfer the raw key to the one-time disclosure dialog.
      onCreated(apiKey);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
      createMutation.reset();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onEscapeKeyDown={(event) => {
          if (isPending) {
            event.preventDefault();
          }
        }}
        onInteractOutside={(event) => {
          if (isPending) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <KeyRound className="size-6" />
          </div>

          <DialogTitle>Create API key</DialogTitle>

          <DialogDescription>
            Generate a project-scoped credential for
            securely publishing events.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
          noValidate
        >
          {/* Key name */}
          <div className="space-y-2">
            <Label htmlFor="api-key-name">
              Key name
            </Label>

            <Input
              id="api-key-name"
              placeholder="e.g. Production Integration"
              maxLength={100}
              disabled={isPending}
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />

            {errors.name ? (
              <p className="text-xs text-destructive">
                {errors.name.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Choose a descriptive name to identify
                this credential.
              </p>
            )}
          </div>

          {/* Expiration options */}
          <fieldset
            className="space-y-2"
            disabled={isPending}
          >
            <legend className="mb-2 text-sm font-medium">
              Expiration
            </legend>

            {expirationOptions.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                  expiration === option.value
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/50"
                }`}
              >
                <input
                  type="radio"
                  value={option.value}
                  className="mt-1 size-4 shrink-0 accent-primary"
                  {...register("expiration")}
                />

                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {option.label}
                  </span>

                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>

          {/* Custom expiration */}
          {expiration === "custom" && (
            <div className="space-y-2">
              <Label htmlFor="api-key-expiration">
                Expiration date and time
              </Label>

              <Input
                id="api-key-expiration"
                type="datetime-local"
                disabled={isPending}
                aria-invalid={Boolean(
                  errors.customExpiration
                )}
                {...register("customExpiration")}
              />

              {errors.customExpiration ? (
                <p className="text-xs text-destructive">
                  {errors.customExpiration.message}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Enter a future date and time in your
                  local timezone.
                </p>
              )}
            </div>
          )}

          {/* Security notice */}
          <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />

            <div className="space-y-1">
              <p className="text-sm font-medium">
                Keep your API key secure
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                The full API key will only be displayed
                once after creation. Store it securely
                and never expose it in public repositories
                or client-side application code.
              </p>
            </div>
          </div>

          {/* Server error */}
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />

              <p className="wrap-break-word">
                {serverError}
              </p>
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
              disabled={isPending}
            >
              {isPending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <KeyRound className="size-4" />
              )}

              {isPending
                ? "Creating..."
                : "Create API key"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
