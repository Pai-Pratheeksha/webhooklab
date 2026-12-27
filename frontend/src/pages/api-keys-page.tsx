
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  KeyRound,
  ShieldCheck,
  ShieldX,
  Clock,
  Plus,
  PlusCircle,
  RefreshCw,
  CircleAlert,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import { useActiveProject } from "@/hooks/use-project";
import { getApiErrorMessage } from "@/lib/api-error";

import { useApiKeys } from "@/features/api-keys/api-key.queries";

import type {
  ApiKey,
  CreatedApiKey,
} from "@/features/api-keys/api-key.types";

import { ApiKeyCard } from "@/features/api-keys/components/api-key-card";

import { CreateApiKeyDialog } from "@/features/api-keys/components/create-api-key-dialog";

import { ApiKeySecretDialog } from "@/features/api-keys/components/api-key-secret-dialog";

import { RevokeApiKeyDialog } from "@/features/api-keys/components/revoke-api-key-dialog";

const PAGE_SIZE = 9;

type DialogState =
  | { type: "create" }
  | { type: "secret"; apiKey: CreatedApiKey }
  | { type: "revoke"; apiKey: ApiKey }
  | null;

interface ApiKeyStatCardProps {
  title: string;
  value?: number;
  description: string;
  icon: LucideIcon;
  iconClassName: string;
  valueClassName?: string;
  isLoading: boolean;
}

function ApiKeyStatCard({
  title,
  value,
  description,
  icon: Icon,
  iconClassName,
  valueClassName,
  isLoading,
}: ApiKeyStatCardProps) {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">
            {title}
          </p>

          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${iconClassName}`}
          >
            <Icon className="size-5" />
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-9 w-16" />
        ) : (
          <p
            className={`text-3xl font-bold tracking-tight tabular-nums ${valueClassName ?? ""}`}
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

interface ApiKeyWorkspaceProps {
  projectId: string;
  projectName: string;
}

function ApiKeyWorkspace({
  projectId,
  projectName,
}: ApiKeyWorkspaceProps) {
  const [page, setPage] = useState(1);

  const [dialog, setDialog] =
    useState<DialogState>(null);

  const apiKeysQuery = useApiKeys(
    projectId,
    page,
    PAGE_SIZE
  );

  const keys = apiKeysQuery.data?.keys ?? [];

  const statistics = apiKeysQuery.isSuccess
    ? apiKeysQuery.data.statistics
    : undefined;

  const pagination =
    apiKeysQuery.data?.pagination;

  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 0;

  function handleCreated(apiKey: CreatedApiKey) {
    setPage(1);

    setDialog({
      type: "secret",
      apiKey,
    });
  }

  function handleRevoked() {
    setDialog(null);
  }

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="API Keys"
          description="Manage credentials for secure event publishing."
        />

        <Button
          onClick={() =>
            setDialog({ type: "create" })
          }
        >
          <Plus className="size-4" />
          Create API key
        </Button>
      </div>

      {/* Current project */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FolderKanban className="size-4 text-muted-foreground" />

        <span className="text-muted-foreground">
          Current project:
        </span>

        <span className="break-all font-medium">
          {projectName}
        </span>
      </div>

      {/* Project-wide statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ApiKeyStatCard
          title="Total API keys"
          value={statistics?.total}
          description="All registered credentials"
          icon={KeyRound}
          iconClassName="bg-primary/10 text-primary"
          isLoading={apiKeysQuery.isPending}
        />

        <ApiKeyStatCard
          title="Active keys"
          value={statistics?.active}
          description="Available for event publishing"
          icon={ShieldCheck}
          iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          valueClassName="text-emerald-600 dark:text-emerald-400"
          isLoading={apiKeysQuery.isPending}
        />

        <ApiKeyStatCard
          title="Expired keys"
          value={statistics?.expired}
          description="Past their expiration date"
          icon={Clock}
          iconClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          valueClassName="text-amber-600 dark:text-amber-400"
          isLoading={apiKeysQuery.isPending}
        />

        <ApiKeyStatCard
          title="Revoked keys"
          value={statistics?.revoked}
          description="Permanently invalidated"
          icon={ShieldX}
          iconClassName="bg-red-500/10 text-red-600 dark:text-red-400"
          valueClassName="text-red-600 dark:text-red-400"
          isLoading={apiKeysQuery.isPending}
        />
      </div>

      {/* Credentials section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">
                Project credentials
              </h2>

              {apiKeysQuery.isSuccess && (
                <Badge variant="secondary">
                  {total}
                </Badge>
              )}
            </div>

            <p className="text-sm text-muted-foreground">
              Create and manage API keys for this project.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={apiKeysQuery.isFetching}
            onClick={() =>
              void apiKeysQuery.refetch()
            }
          >
            <RefreshCw
              className={`size-4 ${
                apiKeysQuery.isFetching
                  ? "animate-spin"
                  : ""
              }`}
            />
            Refresh
          </Button>
        </div>

        {/* Loading state */}
        {apiKeysQuery.isPending ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map(
              (_, index) => (
                <Card key={index}>
                  <CardContent className="space-y-5 p-5">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-11 rounded-xl" />

                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>

                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="ml-auto h-9 w-28" />
                  </CardContent>
                </Card>
              )
            )}
          </div>
        ) : apiKeysQuery.isError ? (
          /* Error state */
          <Card>
            <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
              <CircleAlert className="size-10 text-destructive" />

              <div className="space-y-2">
                <h3 className="font-semibold">
                  Unable to load API keys
                </h3>

                <p className="text-sm text-muted-foreground">
                  {getApiErrorMessage(
                    apiKeysQuery.error
                  )}
                </p>
              </div>

              <Button
                variant="outline"
                disabled={apiKeysQuery.isFetching}
                onClick={() =>
                  void apiKeysQuery.refetch()
                }
              >
                Try again
              </Button>
            </CardContent>
          </Card>
        ) : keys.length === 0 ? (
          /* Empty state */
          <Card>
            <CardContent className="flex flex-col items-center gap-5 p-12 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <KeyRound className="size-8" />
              </div>

              <div className="max-w-sm space-y-2">
                <h3 className="text-lg font-semibold">
                  {page === 1
                    ? "No API keys yet"
                    : "No API keys on this page"}
                </h3>

                <p className="text-sm text-muted-foreground">
                  {page === 1
                    ? "Create your first API key to start publishing events securely."
                    : "Return to the first page to view your credentials."}
                </p>
              </div>

              {page === 1 ? (
                <Button
                  onClick={() =>
                    setDialog({ type: "create" })
                  }
                >
                  <Plus className="size-4" />
                  Create API key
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
          /* API key grid */
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {keys.map((apiKey) => (
              <ApiKeyCard
                key={apiKey.id}
                apiKey={apiKey}
                onRevoke={(selectedKey) =>
                  setDialog({
                    type: "revoke",
                    apiKey: selectedKey,
                  })
                }
              />
            ))}

            {keys.length < PAGE_SIZE && (
              <button
                type="button"
                onClick={() =>
                  setDialog({ type: "create" })
                }
                className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <PlusCircle className="size-6" />
                </div>

                <p className="font-medium">
                  Create another API key
                </p>

                <p className="text-xs text-muted-foreground">
                  Generate a new project credential
                </p>
              </button>
            )}
          </div>
        )}

        {/* Pagination */}
        {apiKeysQuery.isSuccess &&
          totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Showing{" "}
                {(page - 1) * PAGE_SIZE + 1}
                {"–"}
                {Math.min(
                  page * PAGE_SIZE,
                  total
                )}{" "}
                of {total} API keys
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    page <= 1 ||
                    apiKeysQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.max(1, current - 1)
                    )
                  }
                >
                  <ChevronLeft className="size-4" />
                  Previous
                </Button>

                <span className="px-2 text-sm tabular-nums">
                  {page} / {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    page >= totalPages ||
                    page >= 10000 ||
                    apiKeysQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.min(
                        totalPages,
                        10000,
                        current + 1
                      )
                    )
                  }
                >
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
      </section>

      {/* Creation dialog */}
      {dialog?.type === "create" && (
        <CreateApiKeyDialog
          key="create"
          projectId={projectId}
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
          onCreated={handleCreated}
        />
      )}

      {/* One-time raw key disclosure */}
      {dialog?.type === "secret" && (
        <ApiKeySecretDialog
          key={dialog.apiKey.id}
          apiKey={dialog.apiKey}
          onClose={() => setDialog(null)}
        />
      )}

      {/* Revocation dialog */}
      {dialog?.type === "revoke" && (
        <RevokeApiKeyDialog
          key={dialog.apiKey.id}
          apiKey={dialog.apiKey}
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setDialog(null);
            }
          }}
          onRevoked={handleRevoked}
        />
      )}
    </div>
  );
}

export default function ApiKeysPage() {
  const {
    activeProject,
    isLoading,
    error,
    retryProject,
  } = useActiveProject();

  if (isLoading) {
    return (
      <div className="flex min-h-80 items-center justify-center gap-3 text-muted-foreground">
        <LoaderCircle className="size-5 animate-spin" />
        Loading project workspace...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="API Keys"
          description="Manage credentials for secure event publishing."
        />

        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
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
          title="API Keys"
          description="Manage credentials for secure event publishing."
        />

        <Card>
          <CardContent className="flex flex-col items-center gap-5 p-12 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <FolderKanban className="size-8" />
            </div>

            <div className="max-w-sm space-y-2">
              <h3 className="text-lg font-semibold">
                Select a project
              </h3>

              <p className="text-sm text-muted-foreground">
                API keys belong to individual projects.
                Select or create a project to manage
                its credentials.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline">
                <Link to="/projects">
                  View projects
                </Link>
              </Button>

              <Button asChild>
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
    <ApiKeyWorkspace
      key={activeProject.id}
      projectId={activeProject.id}
      projectName={activeProject.name}
    />
  );
}
