import {
  DELIVERY_RETRY_BASE_DELAY_MS,
  DELIVERY_RETRY_MAX_DELAY_MS,
  DELIVERY_RETRY_JITTER_RATIO,
} from "../queues/queue.constants.js";

export function calculateRetryDelay(
  attemptCount: number
): number {
  const baseDelay = Math.min(
    DELIVERY_RETRY_BASE_DELAY_MS *
      2 ** Math.min(Math.max(attemptCount - 1, 0), 20),
    DELIVERY_RETRY_MAX_DELAY_MS
  );

  const jitter = Math.floor(
    Math.random() *
      baseDelay *
      DELIVERY_RETRY_JITTER_RATIO
  );

  return Math.min(
    baseDelay + jitter,
    DELIVERY_RETRY_MAX_DELAY_MS
  );
}