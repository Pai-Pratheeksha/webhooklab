
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  listDeliveries,
  getDelivery,
  listDeliveryAttempts,
  replayDelivery,
} from "./delivery.api";

import { eventKeys } from "@/features/events/event.queries";

import type {
  ListDeliveriesParams,
  ListDeliveryAttemptsParams,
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

  details: (projectId: string) =>
    [
      ...deliveryKeys.project(projectId),
      "detail",
    ] as const,

  detail: (
    projectId: string,
    deliveryId: string
  ) =>
    [
      ...deliveryKeys.details(projectId),
      deliveryId,
    ] as const,

  attempts: (
    projectId: string,
    deliveryId: string
  ) =>
    [
      ...deliveryKeys.detail(projectId, deliveryId),
      "attempts",
    ] as const,

  attemptList: (
    projectId: string,
    deliveryId: string,
    params: ListDeliveryAttemptsParams
  ) =>
    [
      ...deliveryKeys.attempts(projectId, deliveryId),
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

export function useDelivery(
  projectId: string,
  deliveryId: string
) {
  return useQuery({
    queryKey: deliveryKeys.detail(
      projectId,
      deliveryId
    ),

    queryFn: ({ signal }) =>
      getDelivery(
        projectId,
        deliveryId,
        signal
      ),

    enabled: Boolean(projectId && deliveryId),

    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useDeliveryAttempts(
  projectId: string,
  deliveryId: string,
  params: ListDeliveryAttemptsParams = {}
) {
  const normalizedParams: ListDeliveryAttemptsParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };

  return useQuery({
    queryKey: deliveryKeys.attemptList(
      projectId,
      deliveryId,
      normalizedParams
    ),

    queryFn: ({ signal }) =>
      listDeliveryAttempts(
        projectId,
        deliveryId,
        normalizedParams,
        signal
      ),

    enabled: Boolean(projectId && deliveryId),

    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useReplayDelivery() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectId,
      deliveryId,
    }: {
      projectId: string;
      deliveryId: string;
    }) =>
      replayDelivery(projectId, deliveryId),

    retry: false,

    onSuccess: (result, { projectId }) => {
      void queryClient.invalidateQueries({
        queryKey: deliveryKeys.project(projectId),
      });

      void queryClient.invalidateQueries({
        queryKey: eventKeys.lists(projectId),
      });

      void queryClient.invalidateQueries({
        queryKey: eventKeys.detail(
          projectId,
          result.delivery.eventId
        ),
      });
    },
  });
}
