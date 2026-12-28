import axios from "axios";

import { api } from "@/lib/api";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  PublishEventRequest,
  PublishEventResponse,
  EventDetails,
  EventDetailResponse,
  EventListResponse,
  ListEventsParams,
} from "./event.types";

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  throw new Error("VITE_API_BASE_URL is not configured");
}

// Independent API client for external event ingestion.
const eventApi = axios.create({
  baseURL,

  timeout: 15000,

  withCredentials: false,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

// Event publishing

export async function publishEvent(
  request: PublishEventRequest
): Promise<PublishEventResponse> {
  const response = await eventApi.post<
    ApiResponse<PublishEventResponse>
  >("/events", request.input, {
    headers: {
      "X-API-Key": request.apiKey,

      ...(request.idempotencyKey
        ? {
            "Idempotency-Key": request.idempotencyKey,
          }
        : {}),
    },
  });

  return response.data.data;
}

// Event monitoring

function eventPath(projectId: string) {
  return `/projects/${projectId}/events`;
}

export async function listEvents(
  projectId: string,
  params: ListEventsParams = {},
  signal?: AbortSignal
): Promise<EventListResponse> {
  const response = await api.get<
    ApiResponse<EventListResponse>
  >(eventPath(projectId), {
    params,
    signal,
  });

  return response.data.data;
}

export async function getEvent(
  projectId: string,
  eventId: string,
  signal?: AbortSignal
): Promise<EventDetails> {
  const response = await api.get<
    ApiResponse<EventDetailResponse>
  >(`${eventPath(projectId)}/${eventId}`, {
    signal,
  });

  return response.data.data.event;
}