import { useQuery } from "@tanstack/react-query";

import {
  listEvents,
  getEvent,
} from "./event.api";

interface EventQueryOptions {
  poll?: boolean;
}

export const eventKeys = {
  all: ["events"] as const,

  project: (projectId: string) =>
    [...eventKeys.all, projectId] as const,

  lists: (projectId: string) =>
    [...eventKeys.project(projectId), "list"] as const,

  list: (
    projectId: string,
    page: number,
    limit: number,
    type?: string
  ) =>
    [
      ...eventKeys.lists(projectId),
      { page, limit, type },
    ] as const,

  details: (projectId: string) =>
    [...eventKeys.project(projectId), "detail"] as const,

  detail: (
    projectId: string,
    eventId: string
  ) =>
    [
      ...eventKeys.details(projectId),
      eventId,
    ] as const,
};

export function useEvents(
  projectId: string,
  page = 1,
  limit = 20,
  type?: string
) {
  return useQuery({
    queryKey: eventKeys.list(
      projectId,
      page,
      limit,
      type
    ),

    queryFn: ({ signal }) =>
      listEvents(
        projectId,
        { page, limit, type },
        signal
      ),

    enabled: Boolean(projectId),

    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useEvent(
  projectId: string,
  eventId: string,
  options: EventQueryOptions = {}
) {
  const { poll = true } = options;

  return useQuery({
    queryKey: eventKeys.detail(
      projectId,
      eventId
    ),

    queryFn: ({ signal }) =>
      getEvent(
        projectId,
        eventId,
        signal
      ),

    enabled: Boolean(projectId && eventId),

    refetchInterval: poll ? 15_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: poll,
    refetchOnMount: poll ? true : "always",
    retry: false,
  });
}