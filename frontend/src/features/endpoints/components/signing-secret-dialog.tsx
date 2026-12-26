
import { useState } from "react";
import {
  ShieldCheck,
  Copy,
  Check,
  Eye,
  EyeOff,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CreatedEndpoint } from "../endpoint.types";

interface SigningSecretDialogProps {
  endpoint: CreatedEndpoint;
  onClose: () => void;
}

export function SigningSecretDialog({
  endpoint,
  onClose,
}: SigningSecretDialogProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isAcknowledged, setIsAcknowledged] =
    useState(false);

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(
        endpoint.signingSecret
      );

      setIsCopied(true);
      toast.success("Signing secret copied");
    } catch {
      toast.error(
        "Unable to copy. Reveal the secret and copy it manually."
      );

      setIsVisible(true);
    }
  }

  function handleClose() {
    if (!isAcknowledged) return;

    setIsVisible(false);
    setIsCopied(false);
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onEscapeKeyDown={(event) =>
          event.preventDefault()
        }
        onPointerDownOutside={(event) =>
          event.preventDefault()
        }
      >
        <DialogHeader>
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="size-6" />
          </div>

          <DialogTitle>
            Endpoint created successfully
          </DialogTitle>

          <DialogDescription>
            Save the signing secret for {endpoint.name}.
            Your receiving service can use it to verify
            webhook signatures.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />

            <div className="space-y-1">
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                Save this secret now
              </p>

              <p className="text-xs text-muted-foreground">
                This signing secret will not be displayed
                again after you close this dialog.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="signing-secret">
              Signing secret
            </Label>

            <div className="flex items-center gap-1 rounded-lg border bg-muted/30 p-2">
              <input
                id="signing-secret"
                type={isVisible ? "text" : "password"}
                value={endpoint.signingSecret}
                readOnly
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent px-2 font-mono text-xs outline-none"
                onFocus={(event) => {
                  if (isVisible) {
                    event.currentTarget.select();
                  }
                }}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={
                  isVisible
                    ? "Hide signing secret"
                    : "Reveal signing secret"
                }
                onClick={() =>
                  setIsVisible(!isVisible)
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
                size="sm"
                onClick={copySecret}
              >
                {isCopied ? (
                  <Check className="size-4 text-emerald-500" />
                ) : (
                  <Copy className="size-4" />
                )}

                {isCopied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border p-4">
            <p className="text-sm font-medium">
              Keep your signing secret secure
            </p>

            <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              <li>
                Store it in an environment variable or
                secret manager.
              </li>

              <li>
                Never commit it to a Git repository.
              </li>

              <li>
                Never expose it in frontend application
                code.
              </li>
            </ul>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
            <input
              type="checkbox"
              checked={isAcknowledged}
              onChange={(event) =>
                setIsAcknowledged(event.target.checked)
              }
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />

            <span className="text-sm">
              I have securely saved my signing secret.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button
            className="w-full sm:w-auto"
            disabled={!isAcknowledged}
            onClick={handleClose}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
