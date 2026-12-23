
import { logger } from "../../config/logger.js";

import type {
  DeliveryJobData,
} from "../../queues/queue.types.js";

import { decryptSecret } from "../../utils/encryption.js";

import {
  generateWebhookSignature,
} from "../../utils/webhook-signature.js";

import {
  sendWebhookRequest,
} from "../../utils/webhook-http.js";

import {
  claimDelivery,
  getDeliveryContext,
  completeDelivery,
  type DeliveryOutcome,
  type DeliveryResult,
} from "./delivery.service.js";

import { performance } from "node:perf_hooks";
import { WebhookError } from "../../utils/webhook-error.js";

function classifyHttpStatus(
  statusCode: number
): DeliveryOutcome {
  if (statusCode >= 200 && statusCode < 300) {
    return "SUCCEEDED";
  }

  if (
    statusCode === 408 ||
    statusCode === 425 ||
    statusCode === 429 ||
    (statusCode >= 500 && statusCode <= 599)
  ) {
    return "RETRYABLE_FAILURE";
  }

  return "PERMANENT_FAILURE";
}


export async function processDelivery(
  job: DeliveryJobData
): Promise<void> {
  const delivery = await claimDelivery(
    job.deliveryId,
    job.dispatchNumber,
    job.outboxEntryId
  );

  if (!delivery) {
    logger.info(
      { deliveryId: job.deliveryId },
      "Delivery is not eligible for processing"
    );

    return;
  }

  const startedAt = performance.now();

  const elapsedMs = () =>
    Math.round(performance.now() - startedAt);

  logger.info(
    {
      deliveryId: delivery.id,
      attemptNumber: delivery.attemptCount,
    },
    "Delivery claimed"
  );

  const context = await getDeliveryContext(
    delivery.id,
    delivery.leaseToken
  );

  if (!context) {
    logger.warn(
      { deliveryId: delivery.id },
      "Delivery context unavailable or lease expired"
    );

    throw new Error("Delivery context unavailable");
  }

  let result: DeliveryResult;

  if (
    context.project.deletedAt ||
    context.endpoint.deletedAt ||
    !context.endpoint.isActive
  ) {
    result = {
      outcome: "CANCELLED",
      errorMessage:
        "Project or endpoint is no longer active",
      durationMs: elapsedMs(),
    };
  } else {
    const body = JSON.stringify({
      id: context.event.id,
      type: context.event.type,
      createdAt: context.event.createdAt.toISOString(),
      data: context.event.payload,
    });

    let secret: string | undefined;

    try {
      secret = decryptSecret(
        context.endpoint.encryptedSecret
      );
    } catch {
      logger.error(
        { deliveryId: delivery.id },
        "Signing secret decryption failed"
      );
    }

    if (!secret) {
      result = {
        outcome: "PERMANENT_FAILURE",
        errorMessage:
          "Unable to decrypt endpoint signing secret",
        durationMs: elapsedMs(),
      };
    } else {
      const timestamp = Math.floor(Date.now() / 1000);

      const signature = generateWebhookSignature(
        secret,
        timestamp,
        body
      );

      try {
        const response = await sendWebhookRequest(
          context.endpoint.url,
          body,
          {
            "X-Webhook-Id": context.event.id,

            "X-Webhook-Delivery-Id": delivery.id,

            "X-Webhook-Timestamp": String(timestamp),

            "X-Webhook-Signature": signature,

            "X-Webhook-Attempt": String(
              delivery.attemptCount
            ),

            "X-Webhook-Replay-Number": String(
              context.replayNumber
            ),
          }
        );

        result = {
          outcome: classifyHttpStatus(
            response.statusCode
          ),
          statusCode: response.statusCode,
          responseBody: response.responseBody,
          durationMs: response.durationMs,
        };
      } catch (error) {
        const knownError = error instanceof WebhookError;

        result = {
          outcome:
            knownError && !error.retryable
              ? "PERMANENT_FAILURE"
              : "RETRYABLE_FAILURE",

          errorMessage: knownError
            ? error.message
            : "Webhook request failed or timed out",

          durationMs: elapsedMs(),
        };
      }
    }
  }

  const completed = await completeDelivery(
    delivery,
    result
  );

  if (!completed) {
    logger.warn(
      { deliveryId: delivery.id },
      "Delivery lease is no longer owned"
    );

    return;
  }

  logger.info(
    {
      deliveryId: delivery.id,
      attemptNumber: delivery.attemptCount,
      outcome: result.outcome,
      statusCode: result.statusCode,
      durationMs: result.durationMs,
    },
    "Delivery attempt completed"
  );
}
