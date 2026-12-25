
import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  Project,
  ProjectResponse,
  ProjectListResponse,
  ListProjectsParams,
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.types";

export async function listProjects(
  params: ListProjectsParams = {},
  signal?: AbortSignal
): Promise<ProjectListResponse> {
  const response = await api.get<
    ApiResponse<ProjectListResponse>
  >("/projects", {
    params,
    signal,
  });

  return response.data.data;
}

export async function getProject(
  projectId: string,
  signal?: AbortSignal
): Promise<Project> {
  const response = await api.get<
    ApiResponse<ProjectResponse>
  >(`/projects/${projectId}`, {
    signal,
  });

  return response.data.data.project;
}

export async function createProject(
  input: CreateProjectInput
): Promise<Project> {
  const response = await api.post<
    ApiResponse<ProjectResponse>
  >("/projects", input);

  return response.data.data.project;
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectInput
): Promise<Project> {
  const response = await api.patch<
    ApiResponse<ProjectResponse>
  >(`/projects/${projectId}`, input);

  return response.data.data.project;
}

export async function deleteProject(
  projectId: string
): Promise<void> {
  await api.delete(`/projects/${projectId}`);
}
