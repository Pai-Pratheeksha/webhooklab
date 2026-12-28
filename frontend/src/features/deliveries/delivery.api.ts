import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  DeliveryListResponse,
  ListDeliveriesParams,
} from "./delivery.types";

function deliveryPath(projectId: string) {
  return `/projects/${projectId}/deliveries`;
}

export async function listDeliveries(
  projectId: string,
  params: ListDeliveriesParams = {},
  signal?: AbortSignal
): Promise<DeliveryListResponse> {
  const response = await api.get<
    ApiResponse<DeliveryListResponse>
  >(deliveryPath(projectId), {
    params,
    signal,
  });

  return response.data.data;
}