
export type DeliveryStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "RETRYING"
  | "FAILED"
  | "DEAD_LETTER"
  | "CANCELLED";

export type DeliveryAttemptStatus =
  | "STARTED"
  | "SUCCEEDED"
  | "FAILED"
  | "ABANDONED";

export interface DeliveryEvent {
  id: string;
  type: string;
  createdAt: string;
}

export interface DeliveryEndpoint {
  id: string;
  name: string;
  isActive: boolean;
  deletedAt: string | null;
}

export interface Delivery {
  id: string;
  projectId: string;
  eventId: string;
  endpointId: string;

  status: DeliveryStatus;

  replayNumber: number;
  attemptCount: number;
  maxAttempts: number;

  nextAttemptAt: string | null;
  deliveredAt: string | null;

  createdAt: string;
  updatedAt: string;

  event: DeliveryEvent;
  endpoint: DeliveryEndpoint;
}

export interface DeliveryPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListDeliveriesParams {
  page?: number;
  limit?: number;
  status?: DeliveryStatus;
  eventId?: string;
  endpointId?: string;
}

export interface DeliveryListResponse {
  deliveries: Delivery[];
  pagination: DeliveryPagination;
}

export interface DeliveryDetailResponse {
  delivery: Delivery;
}

export interface DeliveryAttempt {
  id: string;
  deliveryId: string;
  attemptNumber: number;

  status: DeliveryAttemptStatus;

  statusCode: number | null;
  responseBody: string | null;
  errorMessage: string | null;
  durationMs: number | null;

  startedAt: string;
  completedAt: string | null;
}

export interface DeliveryAttemptSummary {
  id: string;
  status: DeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
}

export interface ListDeliveryAttemptsParams {
  page?: number;
  limit?: number;
}

export interface DeliveryAttemptsResponse {
  delivery: DeliveryAttemptSummary;
  attempts: DeliveryAttempt[];
  pagination: DeliveryPagination;
}

export interface ReplayedDelivery {
  id: string;
  projectId: string;
  eventId: string;
  endpointId: string;

  status: DeliveryStatus;

  replayNumber: number;
  attemptCount: number;
  maxAttempts: number;

  nextAttemptAt: string | null;
  createdAt: string;
}

export interface ReplayDeliveryResponse {
  originalDeliveryId: string;
  delivery: ReplayedDelivery;
}

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  "PENDING",
  "PROCESSING",
  "SUCCEEDED",
  "RETRYING",
  "FAILED",
  "DEAD_LETTER",
  "CANCELLED",
];

export function canRequestDeliveryReplay(
  delivery: Delivery
): boolean {
  return (
    (delivery.status === "FAILED" ||
      delivery.status === "DEAD_LETTER") &&
    delivery.endpoint.isActive &&
    delivery.endpoint.deletedAt === null
  );
}
