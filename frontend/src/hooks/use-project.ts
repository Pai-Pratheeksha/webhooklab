
import { useContext } from "react";

import { ProjectContext } from
  "@/features/projects/project-context";

export function useActiveProject() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error(
      "useActiveProject must be used within ProjectProvider"
    );
  }

  return context;
}
