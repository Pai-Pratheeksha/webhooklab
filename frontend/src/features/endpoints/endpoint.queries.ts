
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  listEndpoints,
  getEndpoint,
  createEndpoint,
  updateEndpoint,
  deleteEndpoint,
} from "./endpoint.api";

import type {
  CreateEndpointInput,
  UpdateEndpointInput,
} from "./endpoint.types";

export const endpointKeys = {
  all: ["endpoints"] as const,

  project: (projectId: string) =>
    [...endpointKeys.all, projectId] as const,

  lists: (projectId: string) =>
    [...endpointKeys.project(projectId), "list"] as const,

  list: (
    projectId: string,
    page: number,
    limit: number
  ) =>
    [
      ...endpointKeys.lists(projectId),
      { page, limit },
    ] as const,

  details: (projectId: string) =>
    [...endpointKeys.project(projectId), "detail"] as const,

  detail: (
    projectId: string,
    endpointId: string
  ) =>
    [
      ...endpointKeys.details(projectId),
      endpointId,
    ] as const,
};

export function useEndpoints(
  projectId: string | null,
  page = 1,
  limit = 10
) {
  return useQuery({
    queryKey: endpointKeys.list(
      projectId ?? "",
      page,
      limit
    ),

    queryFn: ({ signal }) => {
      if (!projectId) {
        throw new Error("Project is required");
      }

      return listEndpoints(
        projectId,
        { page, limit },
        signal
      );
    },

    enabled: Boolean(projectId),
  });
}

export function useEndpoint(
  projectId: string | null,
  endpointId: string | null
) {
  return useQuery({
    queryKey: endpointKeys.detail(
      projectId ?? "",
      endpointId ?? ""
    ),

    queryFn: ({ signal }) => {
      if (!projectId || !endpointId) {
        throw new Error(
          "Project and endpoint are required"
        );
      }

      return getEndpoint(
        projectId,
        endpointId,
        signal
      );
    },

    enabled: Boolean(projectId && endpointId),
  });
}

export function useCreateEndpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      input,
    }: {
      projectId: string;
      input: CreateEndpointInput;
    }) => createEndpoint(projectId, input),

    gcTime: 0,

    onSuccess: (_endpoint, { projectId }) => {
      void queryClient.invalidateQueries({
        queryKey: endpointKeys.lists(projectId),
      });
    },
  });
}

export function useUpdateEndpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      endpointId,
      input,
    }: {
      projectId: string;
      endpointId: string;
      input: UpdateEndpointInput;
    }) =>
      updateEndpoint(
        projectId,
        endpointId,
        input
      ),

    onSuccess: async (
      endpoint,
      { projectId, endpointId }
    ) => {
      queryClient.setQueryData(
        endpointKeys.detail(projectId, endpointId),
        endpoint
      );

      await queryClient.invalidateQueries({
        queryKey: endpointKeys.lists(projectId),
      });
    },
  });
}

export function useDeleteEndpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      endpointId,
    }: {
      projectId: string;
      endpointId: string;
    }) => deleteEndpoint(projectId, endpointId),

    onSuccess: async (
      _result,
      { projectId, endpointId }
    ) => {
      queryClient.removeQueries({
        queryKey: endpointKeys.detail(
          projectId,
          endpointId
        ),
        exact: true,
      });

      await queryClient.invalidateQueries({
        queryKey: endpointKeys.lists(projectId),
      });
    },
  });
}
