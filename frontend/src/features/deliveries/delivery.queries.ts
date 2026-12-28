import { useQuery } from "@tanstack/react-query";

import { listDeliveries } from "./delivery.api";

import type {
  ListDeliveriesParams,
} from "./delivery.types";

export const deliveryKeys = {
  all: ["deliveries"] as const,

  project: (projectId: string) =>
    [...deliveryKeys.all, projectId] as const,

  lists: (projectId: string) =>
    [
      ...deliveryKeys.project(projectId),
      "list",
    ] as const,

  list: (
    projectId: string,
    params: ListDeliveriesParams
  ) =>
    [
      ...deliveryKeys.lists(projectId),
      params,
    ] as const,
};

export function useDeliveries(
  projectId: string,
  params: ListDeliveriesParams = {}
) {
  const normalizedParams: ListDeliveriesParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
    status: params.status,
    eventId: params.eventId,
    endpointId: params.endpointId,
  };

  return useQuery({
    queryKey: deliveryKeys.list(
      projectId,
      normalizedParams
    ),

    queryFn: ({ signal }) =>
      listDeliveries(
        projectId,
        normalizedParams,
        signal
      ),

    enabled: Boolean(projectId),

    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}