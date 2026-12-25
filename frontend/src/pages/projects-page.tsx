
import { useState } from "react";
import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { useActiveProject } from "@/hooks/use-project";

import {
  Plus,
  FolderKanban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CircleAlert,
  PlusCircle,
  Search,
  X,
  SearchX,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

import { ProjectCard } from "@/features/projects/components/project-card";
import { ProjectFormDialog } from "@/features/projects/components/project-form-dialog";
import { DeleteProjectDialog } from "@/features/projects/components/delete-project-dialog";

import { useProjects } from "@/features/projects/project.queries";
import { useDebounce } from "@/hooks/use-debounce";

import type { Project } from "@/features/projects/project.types";

import { getApiErrorMessage } from "@/lib/api-error";

const PAGE_SIZE = 9;

type ProjectDialog =
  | { type: "create" }
  | { type: "edit"; project: Project }
  | { type: "delete"; project: Project }
  | null;

export function ProjectsPage() {
  const navigate = useNavigate();

  const [searchParams, setSearchParams] =
    useSearchParams();

  const {
    activeProjectId,
    selectProject,
    clearProject,
  } = useActiveProject();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [localDialog, setDialog] =
    useState<ProjectDialog>(null);

  const dialog: ProjectDialog =
    searchParams.get("create") === "1"
      ? { type: "create" }
      : localDialog;

  const normalizedSearch = search.trim();

  const debouncedSearch = useDebounce(
    normalizedSearch,
    350
  );

  const projectsQuery = useProjects(
    page,
    PAGE_SIZE,
    debouncedSearch
  );

  const projects = projectsQuery.data?.projects ?? [];
  const pagination = projectsQuery.data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const isSearchPending =
    normalizedSearch !== debouncedSearch;

  const isSearching = debouncedSearch.length > 0;

  const isTransitioning =
    isSearchPending || projectsQuery.isPlaceholderData;

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function clearSearch() {
    handleSearchChange("");
  }

  function openCreateDialog() {
    setDialog({ type: "create" });
  }

  function closeDialog(open: boolean) {
    if (!open) {
      setDialog(null);

      if (searchParams.has("create")) {
        const nextParams =
          new URLSearchParams(searchParams);

        nextParams.delete("create");

        setSearchParams(nextParams, {
          replace: true,
        });
      }
    }
  }

  function handleProjectSaved() {
    if (dialog?.type === "create") {
      clearSearch();
    }
  }

  function handleProjectDeleted() {
    if (
      dialog?.type === "delete" &&
      dialog.project.id === activeProjectId
    ) {
      clearProject();
    }

    if (projects.length === 1 && page > 1) {
      setPage((current) =>
        Math.max(1, current - 1)
      );
    }
  }

  function handleOpenProject(project: Project) {
    selectProject(project.id);
    navigate("/");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Create and manage your webhook projects."
        actions={
          <Button onClick={openCreateDialog}>
            <Plus className="size-4" />
            New project
          </Button>
        }
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {isSearching ? "Search results" : "All projects"}
          </h2>

          <p
            className="mt-1 text-xs text-muted-foreground"
            aria-live="polite"
          >
            {isTransitioning
              ? "Updating projects..."
              : projectsQuery.isPending
                ? "Loading projects..."
                : projectsQuery.isError
                  ? "Project information unavailable"
                  : isSearching
                    ? `${total} matching ${total === 1 ? "project" : "projects"}`
                    : `${total} ${total === 1 ? "project" : "projects"} in your workspace`}
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              value={search}
              onChange={(event) =>
                handleSearchChange(event.target.value)
              }
              placeholder="Search projects..."
              aria-label="Search projects"
              maxLength={100}
              className="pl-9 pr-9"
            />

            {search && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={
              projectsQuery.isFetching ||
              isSearchPending
            }
            onClick={() =>
              void projectsQuery.refetch()
            }
          >
            <RefreshCw
              className={`size-4 ${
                projectsQuery.isFetching
                  ? "animate-spin"
                  : ""
              }`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {projectsQuery.isPending || isTransitioning ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-busy="true"
        >
          {Array.from({ length: 3 }, (_, index) => (
            <Card
              key={index}
              className="space-y-4 p-6"
            >
              <Skeleton className="size-11 rounded-xl" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <Card className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
          <CircleAlert className="mb-4 size-10 text-destructive" />

          <h3 className="font-semibold">
            Unable to load projects
          </h3>

          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {getApiErrorMessage(projectsQuery.error)}
          </p>

          <Button
            variant="outline"
            className="mt-5"
            disabled={projectsQuery.isFetching}
            onClick={() =>
              void projectsQuery.refetch()
            }
          >
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </Card>
      ) : projects.length === 0 ? (
        <Card className="flex min-h-80 flex-col items-center justify-center p-8 text-center">
          <div className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {isSearching ? (
              <SearchX className="size-8" />
            ) : (
              <FolderKanban className="size-8" />
            )}
          </div>

          <h3 className="text-lg font-semibold">
            {total > 0
              ? "No projects on this page"
              : isSearching
                ? "No matching projects"
                : "Create your first project"}
          </h3>

          <p className="mt-2 max-w-sm wrap-break-word text-sm text-muted-foreground">
            {total > 0
              ? "Return to the first page to view your projects."
              : isSearching
                ? `No projects match "${debouncedSearch}". Try a different search term.`
                : "Projects organize your webhook endpoints, API keys, events and deliveries in one workspace."}
          </p>

          {total > 0 ? (
            <Button
              className="mt-6"
              variant="outline"
              onClick={() => setPage(1)}
            >
              Back to first page
            </Button>
          ) : isSearching ? (
            <Button
              className="mt-6"
              variant="outline"
              onClick={clearSearch}
            >
              <X className="size-4" />
              Clear search
            </Button>
          ) : (
            <Button
              className="mt-6"
              onClick={openCreateDialog}
            >
              <Plus className="size-4" />
              Create project
            </Button>
          )}
        </Card>
      ) : (
        <>
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            aria-busy={projectsQuery.isFetching}
          >
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onOpen={handleOpenProject}
                onEdit={(selected) =>
                  setDialog({
                    type: "edit",
                    project: selected,
                  })
                }
                onDelete={(selected) =>
                  setDialog({
                    type: "delete",
                    project: selected,
                  })
                }
              />
            ))}

            {!isSearching &&
              projects.length < PAGE_SIZE && (
                <button
                  type="button"
                  onClick={openCreateDialog}
                  className="flex min-h-60 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/10 p-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <PlusCircle className="size-6" />
                  </div>

                  <span className="text-sm font-semibold">
                    Create a project
                  </span>

                  <span className="mt-2 text-xs text-muted-foreground">
                    Start a new webhook workspace
                  </span>
                </button>
              )}
          </div>

          {pagination && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                {(pagination.page - 1) *
                  pagination.limit +
                  1}
                –
                {Math.min(
                  pagination.page * pagination.limit,
                  pagination.total
                )}{" "}
                of {pagination.total}{" "}
                {pagination.total === 1
                  ? "project"
                  : "projects"}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous page"
                  disabled={
                    page <= 1 ||
                    projectsQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.max(1, current - 1)
                    )
                  }
                >
                  <ChevronLeft className="size-4" />
                </Button>

                <span className="px-2 text-xs font-medium">
                  Page {page} of{" "}
                  {Math.max(1, totalPages)}
                </span>

                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next page"
                  disabled={
                    page >= totalPages ||
                    page >= 10000 ||
                    projectsQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) => current + 1)
                  }
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {dialog?.type === "create" && (
        <ProjectFormDialog
          key="create-project"
          open
          onOpenChange={closeDialog}
          onSaved={handleProjectSaved}
        />
      )}

      {dialog?.type === "edit" && (
        <ProjectFormDialog
          key={`edit-${dialog.project.id}`}
          open
          project={dialog.project}
          onOpenChange={closeDialog}
          onSaved={handleProjectSaved}
        />
      )}

      {dialog?.type === "delete" && (
        <DeleteProjectDialog
          key={`delete-${dialog.project.id}`}
          open
          project={dialog.project}
          onOpenChange={closeDialog}
          onDeleted={handleProjectDeleted}
        />
      )}
    </div>
  );
}
