
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  listApiKeys,
  createApiKey,
  revokeApiKey,
} from "./api-key.api";

import type {
  CreateApiKeyInput,
} from "./api-key.types";

export const apiKeyKeys = {
  all: ["api-keys"] as const,

  lists: (projectId: string) =>
    [...apiKeyKeys.all, projectId, "list"] as const,

  list: (
    projectId: string,
    page: number,
    limit: number
  ) =>
    [
      ...apiKeyKeys.lists(projectId),
      { page, limit },
    ] as const,
};

export function useApiKeys(
  projectId: string,
  page = 1,
  limit = 10
) {
  return useQuery({
    queryKey: apiKeyKeys.list(
      projectId,
      page,
      limit
    ),

    queryFn: ({ signal }) =>
      listApiKeys(
        projectId,
        { page, limit },
        signal
      ),

    enabled: Boolean(projectId),

    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      input,
    }: {
      projectId: string;
      input: CreateApiKeyInput;
    }) => createApiKey(projectId, input),

    gcTime: 0,
    retry: false,

    onSuccess: (_, { projectId }) => {
      void queryClient.invalidateQueries({
        queryKey: apiKeyKeys.lists(projectId),
      });
    },
  });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      keyId,
    }: {
      projectId: string;
      keyId: string;
    }) => revokeApiKey(projectId, keyId),

    retry: false,

    onSuccess: (_, { projectId }) => {
      void queryClient.invalidateQueries({
        queryKey: apiKeyKeys.lists(projectId),
      });
    },
  });
}
