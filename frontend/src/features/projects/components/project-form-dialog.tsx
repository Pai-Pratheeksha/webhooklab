
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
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

import {
  projectFormSchema,
  type ProjectFormInput,
} from "../project.schema";

import {
  useCreateProject,
  useUpdateProject,
} from "../project.queries";

import type { Project } from "../project.types";

import { getApiErrorMessage } from "@/lib/api-error";

interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project;
  onSaved?: (project: Project) => void;
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  onSaved,
}: ProjectFormDialogProps) {
  const isEditing = Boolean(project);

  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject();

  const [serverError, setServerError] =
    useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormInput>({
    resolver: zodResolver(projectFormSchema),

    defaultValues: {
      name: project?.name ?? "",
      description: project?.description ?? "",
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting) return;

    if (!nextOpen) {
      reset();
      setServerError(null);
    }

    onOpenChange(nextOpen);
  }

  async function onSubmit(values: ProjectFormInput) {
    setServerError(null);

    let savedProject: Project;

    try {
      if (project) {
        savedProject = await updateMutation.mutateAsync({
          projectId: project.id,
          input: {
            name: values.name,
            description: values.description || null,
          },
        });
      } else {
        savedProject = await createMutation.mutateAsync({
          name: values.name,
          description: values.description || undefined,
        });
      }
    } catch (error) {
      setServerError(getApiErrorMessage(error));
      return;
    }

    toast.success(
      isEditing
        ? "Project updated successfully"
        : "Project created successfully"
    );

    reset();
    onOpenChange(false);
    onSaved?.(savedProject);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? "Edit project"
              : "Create a new project"}
          </DialogTitle>

          <DialogDescription>
            {isEditing
              ? "Update your project information."
              : "Create a workspace for your webhook endpoints, events and API keys."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="project-name">
              Project name
            </Label>

            <Input
              id="project-name"
              placeholder="e.g. Commerce Platform"
              disabled={isSubmitting}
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
            <Label htmlFor="project-description">
              Description
              <span className="text-xs font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>

            <textarea
              id="project-description"
              rows={4}
              placeholder="Describe what this project is used for..."
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.description)}
              className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
              {...register("description")}
            />

            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Maximum 500 characters.
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <LoaderCircle className="size-4 animate-spin" />
              )}

              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save changes"
                  : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
