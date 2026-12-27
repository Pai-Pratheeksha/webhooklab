
import { useState } from "react";

import {
  ShieldX,
  TriangleAlert,
  LoaderCircle,
  CircleAlert,
} from "lucide-react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { getApiErrorMessage } from "@/lib/api-error";

import { useRevokeApiKey } from "../api-key.queries";

import {
  getApiKeyStatus,
  type ApiKey,
} from "../api-key.types";

interface RevokeApiKeyDialogProps {
  apiKey: ApiKey;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRevoked: () => void;
}

export function RevokeApiKeyDialog({
  apiKey,
  open,
  onOpenChange,
  onRevoked,
}: RevokeApiKeyDialogProps) {
  const [confirmation, setConfirmation] =
    useState("");

  const [serverError, setServerError] =
    useState<string | null>(null);

  const revokeMutation = useRevokeApiKey();

  const status = getApiKeyStatus(apiKey);

  const isPending = revokeMutation.isPending;

  const canRevoke =
    confirmation === apiKey.name &&
    status !== "revoked" &&
    !isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) {
      return;
    }

    if (!nextOpen) {
      setConfirmation("");
      setServerError(null);
      revokeMutation.reset();
    }

    onOpenChange(nextOpen);
  }

  async function handleRevoke() {
    if (!canRevoke) {
      return;
    }

    setServerError(null);

    try {
      await revokeMutation.mutateAsync({
        projectId: apiKey.projectId,
        keyId: apiKey.id,
      });

      toast.success("API key revoked successfully");

      setConfirmation("");
      revokeMutation.reset();

      onRevoked();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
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
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <ShieldX className="size-6" />
          </div>

          <DialogTitle>
            Revoke API key?
          </DialogTitle>

          <DialogDescription>
            This action permanently invalidates
            the selected credential.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Key information */}
          <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-4">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="wrap-break-word text-sm font-semibold">
                {apiKey.name}
              </p>

              <code className="block break-all font-mono text-xs text-muted-foreground">
                {apiKey.keyPrefix}
                {"••••••••••••"}
              </code>
            </div>

            <Badge
              variant="outline"
              className={
                status === "active"
                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : status === "expired"
                    ? "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400"
              }
            >
              {status === "active"
                ? "Active"
                : status === "expired"
                  ? "Expired"
                  : "Revoked"}
            </Badge>
          </div>

          {/* Revocation warning */}
          <div className="flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />

            <div className="space-y-2">
              <p className="text-sm font-semibold text-destructive">
                This action cannot be undone
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Future event publishing requests using
                this API key will be rejected.
                Applications using this credential must
                switch to another valid API key.
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                Existing events, queued deliveries and
                delivery history will remain unaffected.
              </p>
            </div>
          </div>

          {/* Confirmation */}
          <div className="space-y-2">
            <Label
              htmlFor="revoke-api-key-confirmation"
              className="block wrap-break-word leading-relaxed"
            >
              Type{" "}
              <span className="font-semibold">
                {apiKey.name}
              </span>{" "}
              to confirm.
            </Label>

            <Input
              id="revoke-api-key-confirmation"
              value={confirmation}
              onChange={(event) =>
                setConfirmation(event.target.value)
              }
              placeholder="Enter the API key name"
              disabled={isPending}
              autoComplete="off"
              spellCheck={false}
            />

            <p className="text-xs text-muted-foreground">
              The name must match exactly.
            </p>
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
        </div>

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
            type="button"
            variant="destructive"
            disabled={!canRevoke}
            onClick={handleRevoke}
          >
            {isPending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <ShieldX className="size-4" />
            )}

            {isPending
              ? "Revoking..."
              : "Revoke API key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
