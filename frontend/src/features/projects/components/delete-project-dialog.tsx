
import { useState } from "react";
import {
  LoaderCircle,
  TriangleAlert,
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

import { useDeleteProject } from "../project.queries";

import type { Project } from "../project.types";

import { getApiErrorMessage } from "@/lib/api-error";

interface DeleteProjectDialogProps {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (projectId: string) => void;
}

export function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
  onDeleted,
}: DeleteProjectDialogProps) {
  const [confirmation, setConfirmation] =
    useState("");

  const [serverError, setServerError] =
    useState<string | null>(null);

  const deleteMutation = useDeleteProject();

  const isPending = deleteMutation.isPending;

  const canDelete =
    confirmation === project.name && !isPending;

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) return;

    if (!nextOpen) {
      setConfirmation("");
      setServerError(null);
    }

    onOpenChange(nextOpen);
  }

  async function handleDelete() {
    if (!canDelete) return;

    setServerError(null);

    try {
      await deleteMutation.mutateAsync(project.id);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
      return;
    }

    toast.success("Project deleted successfully");

    setConfirmation("");
    onOpenChange(false);
    onDeleted?.(project.id);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <TriangleAlert className="size-5" />
          </div>

          <DialogTitle>
            Delete project
          </DialogTitle>

          <DialogDescription>
            This will deactivate the project and remove
            access to its associated resources.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
            <p className="wrap-break-word text-sm font-medium">
              {project.name}
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              New event ingestion will no longer be
              available for this project. Requests already
              in flight may still complete.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="delete-confirmation">
              Type the project name to confirm
            </Label>

            <Input
              id="delete-confirmation"
              value={confirmation}
              onChange={(event) =>
                setConfirmation(event.target.value)
              }
              placeholder={project.name}
              disabled={isPending}
              autoComplete="off"
            />
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {serverError}
            </div>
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
            disabled={!canDelete}
            onClick={handleDelete}
          >
            {isPending && (
              <LoaderCircle className="size-4 animate-spin" />
            )}

            {isPending
              ? "Deleting..."
              : "Delete project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
