export type WebhookErrorCode =
  | "INVALID_DESTINATION"
  | "BLOCKED_DESTINATION"
  | "DNS_RESOLUTION_FAILED"
  | "REQUEST_TIMEOUT"
  | "INVALID_RESPONSE"
  | "INCOMPLETE_RESPONSE";

export class WebhookError extends Error {
  constructor(
    public readonly code: WebhookErrorCode,
    message: string,
    public readonly retryable: boolean
  ) {
    super(message);
    this.name = "WebhookError";
  }
}