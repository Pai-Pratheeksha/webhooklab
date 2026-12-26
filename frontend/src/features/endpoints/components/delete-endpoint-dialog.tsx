
import { useState } from "react";
import {
  TriangleAlert,
  LoaderCircle,
  Trash2,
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
import { useDeleteEndpoint } from "../endpoint.queries";
import type { Endpoint } from "../endpoint.types";

interface DeleteEndpointDialogProps {
  endpoint: Endpoint;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

export function DeleteEndpointDialog({
  endpoint,
  open,
  onOpenChange,
  onDeleted,
}: DeleteEndpointDialogProps) {
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const deleteMutation = useDeleteEndpoint();
  const isPending = deleteMutation.isPending;

  const isConfirmed = confirmation === endpoint.name;

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) return;

    onOpenChange(nextOpen);
  }

  async function handleDelete() {
    if (!isConfirmed || isPending) return;

    setError(null);

    try {
      await deleteMutation.mutateAsync({
        projectId: endpoint.projectId,
        endpointId: endpoint.id,
      });

      toast.success("Endpoint deleted successfully");

      onDeleted();
      onOpenChange(false);
    } catch (error) {
      setError(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (isPending) event.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Trash2 className="size-5" />
          </div>

          <DialogTitle>Delete endpoint</DialogTitle>

          <DialogDescription>
            Remove this webhook destination from your project.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <p className="wrap-break-word text-sm font-medium">
              {endpoint.name}
            </p>

            <p className="mt-1 wrap-break-word text-xs text-muted-foreground">
              {endpoint.url}
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />

            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="font-medium text-destructive">
                This action cannot be undone from the dashboard.
              </p>

              <p>
                The endpoint will be deactivated and removed
                from your endpoint list. Existing delivery
                history will be preserved.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="delete-endpoint-confirmation">
              Type the endpoint name to confirm
            </Label>

            <Input
              id="delete-endpoint-confirmation"
              placeholder={endpoint.name}
              value={confirmation}
              disabled={isPending}
              autoComplete="off"
              onChange={(event) =>
                setConfirmation(event.target.value)
              }
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>

          <Button
            variant="destructive"
            disabled={!isConfirmed || isPending}
            onClick={handleDelete}
          >
            {isPending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}

            {isPending ? "Deleting..." : "Delete endpoint"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
