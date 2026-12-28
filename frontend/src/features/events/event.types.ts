export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type EventPayload = Record<string, JsonValue>;

// Event publishing

export interface PublishEventInput {
  type: string;
  payload: EventPayload;
}

export interface PublishEventRequest {
  apiKey: string;
  idempotencyKey?: string;
  input: PublishEventInput;
}

export interface PublishedEvent {
  id: string;
  type: string;
  createdAt: string;
}

export interface PublishEventResponse {
  event: PublishedEvent;
  deliveryCount: number;
  duplicate: boolean;
}

// Event monitoring

export interface EventSummary {
  id: string;
  projectId: string;
  type: string;
  createdAt: string;

  _count: {
    deliveries: number;
  };
}

export interface EventDetails extends EventSummary {
  payload: EventPayload;
  idempotencyKey: string | null;
}

export interface EventPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListEventsParams {
  page?: number;
  limit?: number;
  type?: string;
}

export interface EventListResponse {
  events: EventSummary[];
  pagination: EventPagination;
}

export interface EventDetailResponse {
  event: EventDetails;
}