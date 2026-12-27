
import axios from "axios";

import type { ApiResponse } from "@/features/auth/auth.types";

import type {
  PublishEventRequest,
  PublishEventResponse,
} from "./event.types";

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  throw new Error("VITE_API_BASE_URL is not configured");
}

const eventApi = axios.create({
  baseURL,

  timeout: 15000,

  withCredentials: false,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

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
