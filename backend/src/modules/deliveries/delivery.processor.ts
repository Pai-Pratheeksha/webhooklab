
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
    job.dispatchNumber
  );

  if (!delivery) {
    logger.info(
      { deliveryId: job.deliveryId },
      "Delivery is not eligible for processing"
    );

    return;
  }

  const startedAt = Date.now();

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
      durationMs: Date.now() - startedAt,
    };
  } else {
    const body = JSON.stringify({
      id: context.event.id,
      type: context.event.type,
      createdAt: context.event.createdAt.toISOString(),
      data: context.event.payload,
    });

    const timestamp = Math.floor(Date.now() / 1000);

    let secret: string;

    try {
    secret = decryptSecret(
        context.endpoint.encryptedSecret
    );
    } catch {
    await completeDelivery(delivery, {
        outcome: "PERMANENT_FAILURE",
        errorMessage: "Unable to decrypt endpoint signing secret",
        durationMs: Date.now() - startedAt,
    });

    logger.error(
        { deliveryId: delivery.id },
        "Signing secret decryption failed"
    );

    return;
    }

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

          "X-Webhook-Replay-Number": String(context.replayNumber),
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
    } catch {
      result = {
        outcome: "RETRYABLE_FAILURE",

        errorMessage:
          "Webhook request failed or timed out",

        durationMs: Date.now() - startedAt,
      };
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
