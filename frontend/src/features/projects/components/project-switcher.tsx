import {
  FolderKanban,
  ChevronsUpDown,
  LoaderCircle,
  Check,
  Plus,
  ArrowRight,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useActiveProject } from "@/hooks/use-project";
import { useProjects } from "../project.queries";

export function ProjectSwitcher() {
  const navigate = useNavigate();

  const {
    activeProjectId,
    activeProject,
    isLoading,
    error,
    selectProject,
    clearProject,
    retryProject,
  } = useActiveProject();

  const projectsQuery = useProjects(1, 10);

  const projects = projectsQuery.data?.projects ?? [];

  function handleSelect(projectId: string) {
    selectProject(projectId);
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="max-w-44 justify-between gap-2 sm:max-w-56"
          aria-label="Switch active project"
        >
          {isLoading ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin" />
          ) : (
            <FolderKanban className="size-4 shrink-0 text-primary" />
          )}

          <span className="min-w-0 flex-1 truncate text-left">
            {isLoading
              ? "Loading..."
              : error
                ? "Project unavailable"
                : activeProject?.name ?? "Select project"}
          </span>

          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-64"
      >
        <DropdownMenuLabel>
          Switch project
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {projectsQuery.isPending ? (
          <DropdownMenuItem disabled>
            <LoaderCircle className="size-4 animate-spin" />
            Loading projects...
          </DropdownMenuItem>
        ) : projectsQuery.isError ? (
          <DropdownMenuItem
            onSelect={() => {
              void projectsQuery.refetch();
            }}
          >
            Retry loading projects
          </DropdownMenuItem>
        ) : projects.length === 0 ? (
          <DropdownMenuItem disabled>
            No projects available
          </DropdownMenuItem>
        ) : (
          projects.map((project) => (
            <DropdownMenuItem
              key={project.id}
              onSelect={() => handleSelect(project.id)}
            >
              <FolderKanban className="size-4 shrink-0" />

              <span className="min-w-0 flex-1 truncate">
                {project.name}
              </span>

              {activeProjectId === project.id && (
                <Check className="size-4 shrink-0 text-primary" />
              )}
            </DropdownMenuItem>
          ))
        )}

        <DropdownMenuSeparator />

        {error && (
          <DropdownMenuItem
            onSelect={() => {
              void retryProject();
            }}
          >
            Retry active project
          </DropdownMenuItem>
        )}

        {activeProjectId && (
          <DropdownMenuItem onSelect={clearProject}>
            Clear selection
          </DropdownMenuItem>
        )}

        <DropdownMenuItem
          onSelect={() => navigate("/projects")}
        >
          <ArrowRight className="size-4" />
          View all projects
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => navigate("/projects?create=1")}
        >
          <Plus className="size-4" />
          Create project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}