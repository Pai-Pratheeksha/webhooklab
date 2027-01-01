import { useQuery } from "@tanstack/react-query";

import {
  getProjectStatistics,
} from "./overview.api";

export const overviewKeys = {
  all: ["overview"] as const,

  project: (projectId: string) =>
    [...overviewKeys.all, projectId] as const,

  statistics: (projectId: string) =>
    [
      ...overviewKeys.project(projectId),
      "statistics",
    ] as const,
};

export function useProjectStatistics(
  projectId: string | null | undefined
) {
  return useQuery({
    queryKey: overviewKeys.statistics(
      projectId ?? ""
    ),

    queryFn: ({ signal }) =>
      getProjectStatistics(
        projectId!,
        signal
      ),

    enabled: Boolean(projectId),

    staleTime: 10000,

    refetchInterval: 10000,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: true,

    retry: false,
  });
}