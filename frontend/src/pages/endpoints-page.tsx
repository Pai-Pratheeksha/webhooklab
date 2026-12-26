
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Webhook,
  Plus,
  PlusCircle,
  RefreshCw,
  CircleAlert,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LoaderCircle,
  Power,
  PowerOff,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { useActiveProject } from "@/hooks/use-project";
import { getApiErrorMessage } from "@/lib/api-error";

import {
  useEndpoints,
  useUpdateEndpoint,
} from "@/features/endpoints/endpoint.queries";

import type {
  Endpoint,
  CreatedEndpoint,
} from "@/features/endpoints/endpoint.types";

import { EndpointCard } from "@/features/endpoints/components/endpoint-card";
import { EndpointFormDialog } from "@/features/endpoints/components/endpoint-form-dialog";
import { DeleteEndpointDialog } from "@/features/endpoints/components/delete-endpoint-dialog";
import { SigningSecretDialog } from "@/features/endpoints/components/signing-secret-dialog";

const PAGE_SIZE = 9;

type EndpointDialog =
  | { type: "create" }
  | { type: "edit"; endpoint: Endpoint }
  | { type: "delete"; endpoint: Endpoint }
  | { type: "secret"; endpoint: CreatedEndpoint }
  | null;

interface EndpointStatCardProps {
  title: string;
  value: number | undefined;
  description: string;
  icon: LucideIcon;
  iconClassName: string;
  valueClassName?: string;
  isLoading: boolean;
}

function EndpointStatCard({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
  valueClassName = "",
  isLoading,
}: EndpointStatCardProps) {
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            {title}
          </p>

          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
          >
            <Icon className="size-5" />
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-9 w-16" />
        ) : (
          <p
            className={`text-3xl font-semibold tracking-tight tabular-nums ${valueClassName}`}
          >
            {value ?? "—"}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

interface EndpointWorkspaceProps {
  projectId: string;
  projectName: string;
}

function EndpointWorkspace({
  projectId,
  projectName,
}: EndpointWorkspaceProps) {
  const [page, setPage] = useState(1);

  const [dialog, setDialog] =
    useState<EndpointDialog>(null);

  const [updatingEndpointId, setUpdatingEndpointId] =
    useState<string | null>(null);

  const endpointsQuery = useEndpoints(
    projectId,
    page,
    PAGE_SIZE
  );

  const toggleMutation = useUpdateEndpoint();

  const endpoints =
    endpointsQuery.data?.endpoints ?? [];

  const statistics =
    endpointsQuery.data?.statistics;

  const pagination =
    endpointsQuery.data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  const visibleStatistics = endpointsQuery.isSuccess
    ? statistics
    : undefined;

  function openCreateDialog() {
    setDialog({ type: "create" });
  }

  function closeDialog(open: boolean) {
    if (!open) {
      setDialog(null);
    }
  }

  function handleCreated(endpoint: CreatedEndpoint) {
    setPage(1);

    setDialog({
      type: "secret",
      endpoint,
    });
  }

  function handleDeleted() {
    setDialog(null);

    if (endpoints.length <= 1 && page > 1) {
      setPage((currentPage) =>
        Math.max(1, currentPage - 1)
      );
    }
  }

  async function handleToggle(endpoint: Endpoint) {
    if (updatingEndpointId) return;

    setUpdatingEndpointId(endpoint.id);

    try {
      await toggleMutation.mutateAsync({
        projectId,
        endpointId: endpoint.id,
        input: {
          isActive: !endpoint.isActive,
        },
      });

      toast.success(
        endpoint.isActive
          ? "Endpoint deactivated"
          : "Endpoint activated"
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setUpdatingEndpointId(null);
      toggleMutation.reset();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Endpoints"
        description="Register and manage your webhook destinations."
        actions={
          <Button onClick={openCreateDialog}>
            <Plus className="size-4" />
            New endpoint
          </Button>
        }
      />

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <FolderKanban className="size-4 shrink-0 text-primary" />

        <span className="text-sm text-muted-foreground">
          Current project:
        </span>

        <span className="min-w-0 wrap-break-word text-sm font-medium">
          {projectName}
        </span>
      </div>

      <div
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        aria-label="Endpoint statistics"
        aria-live="polite"
      >
        <EndpointStatCard
          title="Total endpoints"
          value={visibleStatistics?.total}
          description="Registered destinations"
          icon={Webhook}
          iconClassName="bg-primary/10 text-primary"
          isLoading={endpointsQuery.isPending}
        />

        <EndpointStatCard
          title="Active endpoints"
          value={visibleStatistics?.active}
          description="Enabled destinations"
          icon={Power}
          iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          valueClassName="text-emerald-600 dark:text-emerald-400"
          isLoading={endpointsQuery.isPending}
        />

        <EndpointStatCard
          title="Inactive endpoints"
          value={visibleStatistics?.inactive}
          description="Disabled destinations"
          icon={PowerOff}
          iconClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          valueClassName="text-amber-600 dark:text-amber-400"
          isLoading={endpointsQuery.isPending}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">
            Webhook destinations
          </h2>

          {endpointsQuery.isSuccess && (
            <Badge variant="secondary">
              {total}
            </Badge>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={endpointsQuery.isFetching}
          onClick={() => void endpointsQuery.refetch()}
        >
          <RefreshCw
            className={`size-4 ${
              endpointsQuery.isFetching
                ? "animate-spin"
                : ""
            }`}
          />

          Refresh
        </Button>
      </div>

      {endpointsQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton
              key={index}
              className="h-64 rounded-xl"
            />
          ))}
        </div>
      ) : endpointsQuery.isError ? (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
            <CircleAlert className="size-10 text-destructive" />

            <div className="space-y-1">
              <h3 className="font-semibold">
                Unable to load endpoints
              </h3>

              <p className="text-sm text-muted-foreground">
                {getApiErrorMessage(endpointsQuery.error)}
              </p>
            </div>

            <Button
              variant="outline"
              onClick={() => void endpointsQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : endpoints.length === 0 ? (
        <Card>
          <CardContent className="flex min-h-72 flex-col items-center justify-center gap-4 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Webhook className="size-8" />
            </div>

            <div className="max-w-sm space-y-2">
              <h3 className="text-lg font-semibold">
                {total === 0
                  ? "No endpoints yet"
                  : "No endpoints on this page"}
              </h3>

              <p className="text-sm text-muted-foreground">
                {total === 0
                  ? "Create your first webhook endpoint to start receiving events from this project."
                  : "Return to the first page to view your endpoints."}
              </p>
            </div>

            {total === 0 ? (
              <Button onClick={openCreateDialog}>
                <Plus className="size-4" />
                Create your first endpoint
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => setPage(1)}
              >
                Back to first page
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {endpoints.map((endpoint) => (
            <EndpointCard
              key={endpoint.id}
              endpoint={endpoint}
              isUpdating={updatingEndpointId === endpoint.id}
              onEdit={(endpoint) =>
                setDialog({
                  type: "edit",
                  endpoint,
                })
              }
              onDelete={(endpoint) =>
                setDialog({
                  type: "delete",
                  endpoint,
                })
              }
              onToggle={(endpoint) =>
                void handleToggle(endpoint)
              }
            />
          ))}

          {endpoints.length < PAGE_SIZE && (
            <button
              type="button"
              onClick={openCreateDialog}
              className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <PlusCircle className="size-8" />

              <span className="text-sm font-medium">
                Add another endpoint
              </span>
            </button>
          )}
        </div>
      )}

      {endpointsQuery.isSuccess && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm text-muted-foreground">
            {endpoints.length > 0
              ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                  page * PAGE_SIZE,
                  total
                )} of ${total} endpoints`
              : `Total: ${total} endpoints`}
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={
                page <= 1 ||
                endpointsQuery.isFetching
              }
              onClick={() =>
                setPage((current) => current - 1)
              }
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>

            <span className="px-2 text-xs text-muted-foreground">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={
                page >= totalPages ||
                page >= 10000 ||
                endpointsQuery.isFetching
              }
              onClick={() =>
                setPage((current) => current + 1)
              }
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {dialog?.type === "create" && (
        <EndpointFormDialog
          key="create"
          projectId={projectId}
          open
          onOpenChange={closeDialog}
          onCreated={handleCreated}
          onUpdated={() => setDialog(null)}
        />
      )}

      {dialog?.type === "edit" && (
        <EndpointFormDialog
          key={`edit-${dialog.endpoint.id}`}
          projectId={projectId}
          endpoint={dialog.endpoint}
          open
          onOpenChange={closeDialog}
          onCreated={handleCreated}
          onUpdated={() => setDialog(null)}
        />
      )}

      {dialog?.type === "delete" && (
        <DeleteEndpointDialog
          key={`delete-${dialog.endpoint.id}`}
          endpoint={dialog.endpoint}
          open
          onOpenChange={closeDialog}
          onDeleted={handleDeleted}
        />
      )}

      {dialog?.type === "secret" && (
        <SigningSecretDialog
          key={`secret-${dialog.endpoint.id}`}
          endpoint={dialog.endpoint}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

export default function EndpointsPage() {
  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Endpoints"
          description="Manage your webhook destinations."
        />

        <Card>
          <CardContent className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-5 animate-spin" />
            Loading project...
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Endpoints"
          description="Manage your webhook destinations."
        />

        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center gap-4 text-center">
            <CircleAlert className="size-10 text-destructive" />

            <h3 className="font-semibold">
              Unable to load project
            </h3>

            <p className="text-sm text-muted-foreground">
              {error}
            </p>

            <Button
              variant="outline"
              onClick={() => void retryProject()}
            >
              <RefreshCw className="size-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Endpoints"
          description="Manage your webhook destinations."
        />

        <Card>
          <CardContent className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <FolderKanban className="size-8" />
            </div>

            <div className="max-w-sm space-y-2">
              <h3 className="text-lg font-semibold">
                Select a project
              </h3>

              <p className="text-sm text-muted-foreground">
                Webhook endpoints belong to a project.
                Select an existing project or create a new
                one to continue.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/projects">
                  View projects
                </Link>
              </Button>

              <Button variant="outline" asChild>
                <Link to="/projects?create=1">
                  <Plus className="size-4" />
                  Create project
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <EndpointWorkspace
      key={activeProject.id}
      projectId={activeProject.id}
      projectName={activeProject.name}
    />
  );
}
