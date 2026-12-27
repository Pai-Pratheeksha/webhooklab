
export interface ApiKey {
  id: string;
  projectId: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreatedApiKey extends ApiKey {
  apiKey: string;
}

export type ApiKeyStatus =
  | "active"
  | "expired"
  | "revoked";

export interface ApiKeyStatistics {
  total: number;
  active: number;
  expired: number;
  revoked: number;
}

export interface ApiKeyPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiKeyListResponse {
  keys: ApiKey[];
  statistics: ApiKeyStatistics;
  pagination: ApiKeyPagination;
}

export interface CreateApiKeyResponse {
  key: CreatedApiKey;
}

export interface ListApiKeysParams {
  page?: number;
  limit?: number;
}

export interface CreateApiKeyInput {
  name: string;
  expiresAt?: string;
}

export function getApiKeyStatus(
  key: ApiKey,
  now = Date.now()
): ApiKeyStatus {
  if (key.revokedAt !== null) {
    return "revoked";
  }

  if (
    key.expiresAt !== null &&
    new Date(key.expiresAt).getTime() <= now
  ) {
    return "expired";
  }

  return "active";
}
