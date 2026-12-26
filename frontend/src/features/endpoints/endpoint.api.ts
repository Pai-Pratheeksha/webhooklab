
import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  Endpoint,
  CreatedEndpoint,
  EndpointResponse,
  EndpointListResponse,
  CreateEndpointResponse,
  ListEndpointsParams,
  CreateEndpointInput,
  UpdateEndpointInput,
} from "./endpoint.types";

function endpointPath(projectId: string) {
  return `/projects/${projectId}/endpoints`;
}

export async function listEndpoints(
  projectId: string,
  params: ListEndpointsParams = {},
  signal?: AbortSignal
): Promise<EndpointListResponse> {
  const response = await api.get<
    ApiResponse<EndpointListResponse>
  >(endpointPath(projectId), {
    params,
    signal,
  });

  return response.data.data;
}

export async function getEndpoint(
  projectId: string,
  endpointId: string,
  signal?: AbortSignal
): Promise<Endpoint> {
  const response = await api.get<
    ApiResponse<EndpointResponse>
  >(`${endpointPath(projectId)}/${endpointId}`, {
    signal,
  });

  return response.data.data.endpoint;
}

export async function createEndpoint(
  projectId: string,
  input: CreateEndpointInput
): Promise<CreatedEndpoint> {
  const response = await api.post<
    ApiResponse<CreateEndpointResponse>
  >(endpointPath(projectId), input);

  return response.data.data.endpoint;
}

export async function updateEndpoint(
  projectId: string,
  endpointId: string,
  input: UpdateEndpointInput
): Promise<Endpoint> {
  const response = await api.patch<
    ApiResponse<EndpointResponse>
  >(
    `${endpointPath(projectId)}/${endpointId}`,
    input
  );

  return response.data.data.endpoint;
}

export async function deleteEndpoint(
  projectId: string,
  endpointId: string
): Promise<void> {
  await api.delete(
    `${endpointPath(projectId)}/${endpointId}`
  );
}
