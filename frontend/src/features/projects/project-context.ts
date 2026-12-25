
import { createContext } from "react";

import type { Project } from "./project.types";

export interface ProjectContextValue {
  activeProjectId: string | null;

  activeProject: Project | null;

  isLoading: boolean;

  error: string | null;

  selectProject: (projectId: string) => void;

  clearProject: () => void;

  retryProject: () => Promise<void>;
}

export const ProjectContext =
  createContext<ProjectContextValue | undefined>(
    undefined
  );
