
import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import axios from "axios";

import { useAuth } from "@/hooks/use-auth";
import { getApiErrorMessage } from "@/lib/api-error";

import { ProjectContext } from "./project-context";
import { useProject } from "./project.queries";

interface ProjectProviderProps {
  children: ReactNode;
}

interface ProjectSessionProps {
  children: ReactNode;
  userId: string;
}

function ProjectSession({
  children,
  userId,
}: ProjectSessionProps) {
  const storageKey =
    `webhooklab-active-project:${userId}`;

  const [selectedProjectId, setSelectedProjectId] =
    useState<string | null>(() => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    });

  const projectQuery = useProject(
    selectedProjectId
  );

  const isProjectUnavailable =
    axios.isAxiosError(projectQuery.error) &&
    projectQuery.error.response?.status === 404;

  const activeProjectId = isProjectUnavailable
    ? null
    : selectedProjectId;

  const activeProject =
    activeProjectId && !projectQuery.isError
      ? projectQuery.data ?? null
      : null;

  useEffect(() => {
    if (!isProjectUnavailable || !selectedProjectId) {
      return;
    }

    try {
      if (
        localStorage.getItem(storageKey) ===
        selectedProjectId
      ) {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Storage may be unavailable.
    }
  }, [
    isProjectUnavailable,
    selectedProjectId,
    storageKey,
  ]);

  function selectProject(projectId: string) {
    setSelectedProjectId(projectId);

    try {
      localStorage.setItem(storageKey, projectId);
    } catch {
      // Selection remains available in memory.
    }
  }

  function clearProject() {
    setSelectedProjectId(null);

    try {
      localStorage.removeItem(storageKey);
    } catch {
      // In-memory selection has already been cleared.
    }
  }

  async function retryProject() {
    if (selectedProjectId) {
      await projectQuery.refetch();
    }
  }

  const error =
    projectQuery.isError && !isProjectUnavailable
      ? getApiErrorMessage(projectQuery.error)
      : null;

  return (
    <ProjectContext.Provider
      value={{
        activeProjectId,
        activeProject,

        isLoading:
          Boolean(activeProjectId) &&
          projectQuery.isPending,

        error,
        selectProject,
        clearProject,
        retryProject,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function ProjectProvider({
  children,
}: ProjectProviderProps) {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <ProjectSession
      key={user.id}
      userId={user.id}
    >
      {children}
    </ProjectSession>
  );
}
