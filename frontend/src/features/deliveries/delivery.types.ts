export type DeliveryStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "RETRYING"
  | "FAILED"
  | "DEAD_LETTER"
  | "CANCELLED";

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