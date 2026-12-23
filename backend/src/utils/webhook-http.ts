
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import {
  validateWebhookUrlSyntax,
  isPublicIp,
} from "./webhook-url.js";

import { request } from "node:https";

import {
  WEBHOOK_REQUEST_TIMEOUT_MS,
  WEBHOOK_MAX_RESPONSE_BYTES,
} from "../queues/queue.constants.js";

import { performance } from "node:perf_hooks";
import { AppError } from "./app-error.js";
import { WebhookError } from "./webhook-error.js";

interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export async function resolveWebhookDestination(
  rawUrl: string
): Promise<{
  url: URL;
  address: ResolvedAddress;
}> {
  let url: URL;

  try {
    url = validateWebhookUrlSyntax(rawUrl);
  } catch (error) {
    if (error instanceof AppError) {
      throw new WebhookError(
        "INVALID_DESTINATION",
        "Webhook destination violates URL policy",
        false
      );
    }

    throw error;
  }

  const hostname = url.hostname
    .replace(/^\[/, "")
    .replace(/\]$/, "");

  const family = isIP(hostname);

  let addresses: {
    address: string;
    family: number;
  }[];

  try {
    addresses = family
      ? [{ address: hostname, family }]
      : await lookup(hostname, {
          all: true,
          verbatim: true,
        });
  } catch {
    throw new WebhookError(
      "DNS_RESOLUTION_FAILED",
      "Webhook hostname could not be resolved",
      true
    );
  }

  if (addresses.length === 0) {
    throw new WebhookError(
      "DNS_RESOLUTION_FAILED",
      "Webhook hostname has no IP addresses",
      true
    );
  }

  if (
    addresses.some(
      (entry) => !isPublicIp(entry.address)
    )
  ) {
    throw new WebhookError(
      "BLOCKED_DESTINATION",
      "Webhook destination resolves to a blocked IP address",
      false
    );
  }

  const selected = addresses[0];

  if (
    !selected ||
    (selected.family !== 4 && selected.family !== 6)
  ) {
    throw new WebhookError(
      "DNS_RESOLUTION_FAILED",
      "Unable to resolve webhook destination",
      true
    );
  }

  return {
    url,
    address: {
      address: selected.address,
      family: selected.family,
    },
  };
}

export interface WebhookHttpResult {
  statusCode: number;
  responseBody: string;
  durationMs: number;
}

export async function sendWebhookRequest(
  rawUrl: string,
  body: string,
  headers: Record<string, string>
): Promise<WebhookHttpResult> {
  const startedAt = performance.now();

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, WEBHOOK_REQUEST_TIMEOUT_MS);

  try {
    const destination = await Promise.race([
      resolveWebhookDestination(rawUrl),

      new Promise<never>((_, reject) => {
        controller.signal.addEventListener(
          "abort",
          () => reject(new WebhookError(
                "REQUEST_TIMEOUT",
                "Webhook request timed out",
                true
              )),
          { once: true }
        );
      }),
    ]);

    const { url, address } = destination;

    return await new Promise<WebhookHttpResult>(
      (resolve, reject) => {
        const req = request(
          url,
          {
            method: "POST",

            agent: false,

            family: address.family,

            rejectUnauthorized: true,

            signal: controller.signal,

            lookup: (_hostname, _options, callback) => {
              callback(
                null,
                address.address,
                address.family
              );
            },

            headers: {
              ...headers,
              "Content-Type": "application/json",
              "Content-Length": Buffer.byteLength(body),
              "User-Agent": "WebhookLab/1.0",
              "Accept-Encoding": "identity",
            },
          },
          (res) => {
            const chunks: Buffer[] = [];

            let capturedBytes = 0;

            res.on("data", (chunk: Buffer) => {
              const remaining =
                WEBHOOK_MAX_RESPONSE_BYTES -
                capturedBytes;

              if (remaining > 0) {
                const part = chunk.subarray(
                  0,
                  remaining
                );

                chunks.push(part);
                capturedBytes += part.length;
              }
            });

            res.on("end", () => {
              const statusCode = res.statusCode;

              if (
                statusCode === undefined ||
                !Number.isInteger(statusCode) ||
                statusCode < 100 ||
                statusCode > 599
              ) {
                reject(new WebhookError(
                  "INVALID_RESPONSE",
                  "Invalid HTTP response status",
                  true
                ));
                return;
              }

              resolve({
                statusCode,
                responseBody: Buffer.concat(chunks)
                  .toString("utf8"),
                durationMs: Math.round(
                  performance.now() - startedAt
                ),
              });
            });

            res.on("error", reject);

            res.on("close", () => {
              if (!res.complete) {
                reject(new WebhookError(
                  "INCOMPLETE_RESPONSE",
                  "Incomplete webhook response",
                  true
                ));
              }
            });

            res.on("aborted", () => {
              reject(
                new WebhookError(
                  "INCOMPLETE_RESPONSE",
                  "Webhook response aborted",
                  true
                )
              );
            });
          }
        );

        req.on("error", reject);

        req.end(body);
      }
    );
  } finally {
    clearTimeout(timeout);
  }
}
