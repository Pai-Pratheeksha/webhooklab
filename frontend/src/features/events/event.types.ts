
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type EventPayload = Record<string, JsonValue>;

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
