
import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  Delivery,
  DeliveryDetailResponse,
  DeliveryListResponse,
  ListDeliveriesParams,
  ListDeliveryAttemptsParams,
  DeliveryAttemptsResponse,
  ReplayDeliveryResponse,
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

export async function getDelivery(
  projectId: string,
  deliveryId: string,
  signal?: AbortSignal
): Promise<Delivery> {
  const response = await api.get<
    ApiResponse<DeliveryDetailResponse>
  >(`${deliveryPath(projectId)}/${deliveryId}`, {
    signal,
  });

  return response.data.data.delivery;
}

export async function listDeliveryAttempts(
  projectId: string,
  deliveryId: string,
  params: ListDeliveryAttemptsParams = {},
  signal?: AbortSignal
): Promise<DeliveryAttemptsResponse> {
  const response = await api.get<
    ApiResponse<DeliveryAttemptsResponse>
  >(
    `${deliveryPath(projectId)}/${deliveryId}/attempts`,
    {
      params,
      signal,
    }
  );

  return response.data.data;
}

export async function replayDelivery(
  projectId: string,
  deliveryId: string
): Promise<ReplayDeliveryResponse> {
  const response = await api.post<
    ApiResponse<ReplayDeliveryResponse>
  >(
    `${deliveryPath(projectId)}/${deliveryId}/replay`
  );

  return response.data.data;
}
