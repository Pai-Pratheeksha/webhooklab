
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";

import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
} from "./project.api";

import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.types";

export const projectKeys = {
  all: ["projects"] as const,

  lists: () =>
    [...projectKeys.all, "list"] as const,

  list: (
    page: number,
    limit: number,
    search = ""
  ) =>
    [
      ...projectKeys.lists(),
      { page, limit, search },
    ] as const,

  details: () =>
    [...projectKeys.all, "detail"] as const,

  detail: (projectId: string) =>
    [...projectKeys.details(), projectId] as const,
};

export function useProjects(
  page = 1,
  limit = 10,
  search = ""
) {
  const normalizedSearch = search.trim();

  return useQuery({
    queryKey: projectKeys.list(
      page,
      limit,
      normalizedSearch
    ),

    queryFn: ({ signal }) =>
      listProjects(
        {
          page,
          limit,
          search: normalizedSearch || undefined,
        },
        signal
      ),

    placeholderData: keepPreviousData,
  });
}

export function useProject(
  projectId: string | null
) {
  return useQuery({
    queryKey: projectKeys.detail(projectId ?? ""),

    queryFn: ({ signal }) => {
      if (!projectId) {
        throw new Error("Project ID is required");
      }

      return getProject(projectId, signal);
    },

    enabled: Boolean(projectId),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      createProject(input),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: projectKeys.lists(),
      });
    },
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      input,
    }: {
      projectId: string;
      input: UpdateProjectInput;
    }) => updateProject(projectId, input),

    onSuccess: async (project) => {
      queryClient.setQueryData(
        projectKeys.detail(project.id),
        project
      );

      await queryClient.invalidateQueries({
        queryKey: projectKeys.lists(),
      });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteProject,

    onSuccess: async (_, projectId) => {
      queryClient.removeQueries({
        queryKey: projectKeys.detail(projectId),
        exact: true,
      });

      await queryClient.invalidateQueries({
        queryKey: projectKeys.lists(),
      });
    },
  });
}
