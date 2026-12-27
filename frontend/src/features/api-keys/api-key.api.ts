
import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  CreatedApiKey,
  ApiKeyListResponse,
  CreateApiKeyResponse,
  ListApiKeysParams,
  CreateApiKeyInput,
} from "./api-key.types";

function apiKeyPath(projectId: string) {
  return `/projects/${projectId}/api-keys`;
}

export async function listApiKeys(
  projectId: string,
  params: ListApiKeysParams = {},
  signal?: AbortSignal
): Promise<ApiKeyListResponse> {
  const response = await api.get<
    ApiResponse<ApiKeyListResponse>
  >(apiKeyPath(projectId), {
    params,
    signal,
  });

  return response.data.data;
}

export async function createApiKey(
  projectId: string,
  input: CreateApiKeyInput
): Promise<CreatedApiKey> {
  const response = await api.post<
    ApiResponse<CreateApiKeyResponse>
  >(apiKeyPath(projectId), input);

  return response.data.data.key;
}

export async function revokeApiKey(
  projectId: string,
  keyId: string
): Promise<void> {
  await api.delete(
    `${apiKeyPath(projectId)}/${keyId}`
  );
}
