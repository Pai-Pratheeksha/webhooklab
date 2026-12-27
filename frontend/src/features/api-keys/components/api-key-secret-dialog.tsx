
import { useState } from "react";

import {
  ShieldCheck,
  TriangleAlert,
  Eye,
  EyeOff,
  Copy,
  Check,
} from "lucide-react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CreatedApiKey } from "../api-key.types";

interface ApiKeySecretDialogProps {
  apiKey: CreatedApiKey;
  onClose: () => void;
}

export function ApiKeySecretDialog({
  apiKey,
  onClose,
}: ApiKeySecretDialogProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isAcknowledged, setIsAcknowledged] =
    useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        apiKey.apiKey
      );

      setIsCopied(true);

      toast.success("API key copied to clipboard");
    } catch {
      toast.error(
        "Unable to copy automatically. Reveal the key and copy it manually."
      );
    }
  }

  function handleClose() {
    if (!isAcknowledged) {
      return;
    }

    setIsVisible(false);
    setIsCopied(false);
    setIsAcknowledged(false);

    onClose();
  }

  return (
    <Dialog
      open={true}
      onOpenChange={(open) => {
        if (!open) {
          handleClose();
        }
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onEscapeKeyDown={(event) => {
          event.preventDefault();
        }}
        onInteractOutside={(event) => {
          event.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="size-6" />
          </div>

          <DialogTitle>
            API key created successfully
          </DialogTitle>

          <DialogDescription>
            Your new credential is ready for secure
            event publishing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Key information */}
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Key name
              </p>

              <p className="wrap-break-word text-sm font-semibold">
                {apiKey.name}
              </p>
            </div>

            <div className="mt-3 space-y-1">
              <p className="text-xs text-muted-foreground">
                Expiration
              </p>

              <p className="text-sm font-medium">
                {apiKey.expiresAt
                  ? new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(
                      new Date(apiKey.expiresAt)
                    )
                  : "Never expires"}
              </p>
            </div>
          </div>

          {/* Raw API key */}
          <div className="space-y-2">
            <label
              htmlFor="generated-api-key"
              className="text-sm font-medium"
            >
              Your API key
            </label>

            <div className="flex items-center gap-2">
              <Input
                id="generated-api-key"
                type={isVisible ? "text" : "password"}
                value={apiKey.apiKey}
                readOnly
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 font-mono text-xs"
              />

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() =>
                  setIsVisible((current) => !current)
                }
                aria-label={
                  isVisible
                    ? "Hide API key"
                    : "Reveal API key"
                }
                title={
                  isVisible
                    ? "Hide API key"
                    : "Reveal API key"
                }
              >
                {isVisible ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleCopy}
                aria-label="Copy API key"
                title="Copy API key"
              >
                {isCopied ? (
                  <Check className="size-4 text-emerald-500" />
                ) : (
                  <Copy className="size-4" />
                )}
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Use this credential in the X-API-Key
              request header when publishing events.
            </p>
          </div>

          {/* One-time disclosure warning */}
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />

            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                Save your API key now
              </p>

              <p className="text-xs leading-relaxed text-muted-foreground">
                This is the only time the full API key
                will be displayed. Store it in a secure
                password manager or server-side secret
                store. If you lose it, you must generate
                a new key.
              </p>
            </div>
          </div>

          {/* Confirmation */}
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
            <input
              type="checkbox"
              checked={isAcknowledged}
              onChange={(event) =>
                setIsAcknowledged(
                  event.target.checked
                )
              }
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />

            <span className="text-sm">
              I have securely saved my API key and
              understand that it cannot be retrieved
              again.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            disabled={!isAcknowledged}
            onClick={handleClose}
            className="w-full sm:w-auto"
          >
            <Check className="size-4" />
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
