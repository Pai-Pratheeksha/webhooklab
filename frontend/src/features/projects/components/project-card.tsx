
import {
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Ellipsis,
  Pencil,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Project } from "../project.types";

interface ProjectCardProps {
  project: Project;
  onOpen: (project: Project) => void;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export function ProjectCard({
  project,
  onOpen,
  onEdit,
  onDelete,
}: ProjectCardProps) {
  const createdDate = new Date(
    project.createdAt
  ).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Card className="group flex h-full min-w-0 flex-col transition-all duration-200 hover:border-primary/40 hover:shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FolderKanban className="size-5" />
        </div>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Actions for ${project.name}`}
            >
              <Ellipsis className="size-5" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => onEdit(project)}
            >
              <Pencil className="size-4" />
              Edit project
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onDelete(project)}
            >
              <Trash2 className="size-4" />
              Delete project
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="flex-1">
        <h3
          className="truncate text-lg font-semibold tracking-tight"
          title={project.name}
        >
          {project.name}
        </h3>

        <p className="mt-2 min-h-10 line-clamp-2 wrap-break-word text-sm text-muted-foreground">
          {project.description ||
            "No description provided."}
        </p>

        <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
          <CalendarDays className="size-3.5" />
          Created {createdDate}
        </div>
      </CardContent>

      <CardFooter className="border-t pt-4">
        <Button
          variant="ghost"
          className="w-full justify-between"
          onClick={() => onOpen(project)}
        >
          Open project
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Button>
      </CardFooter>
    </Card>
  );
}
