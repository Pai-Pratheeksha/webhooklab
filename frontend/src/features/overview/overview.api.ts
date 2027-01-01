import { api } from "@/lib/api";

import type {
  ApiResponse,
} from "@/features/auth/auth.types";

import type {
  ProjectStatisticsResponse,
} from "./overview.types";

export async function getProjectStatistics(
  projectId: string,
  signal?: AbortSignal
) {
  const response = await api.get<
    ApiResponse<ProjectStatisticsResponse>
  >(
    `/projects/${projectId}/statistics`,
    {
      signal,
    }
  );

  return response.data.data.statistics;
}