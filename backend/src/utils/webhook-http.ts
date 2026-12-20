
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

import {
  validateWebhookUrlSyntax,
} from "./webhook-url.js";

import { request } from "node:https";

import {
  WEBHOOK_REQUEST_TIMEOUT_MS,
  WEBHOOK_MAX_RESPONSE_BYTES,
} from "../queues/queue.constants.js";

interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

function isPublicAddress(address: string): boolean {
  try {
    const parsed = ipaddr.process(address);

    if (parsed.range() !== "unicast") {
      return false;
    }

    if (parsed.kind() === "ipv6") {
      return (parsed as ipaddr.IPv6).match(
        ipaddr.IPv6.parse("2000::"),
        3
      );
    }

    return true;
  } catch {
    return false;
  }
}

export async function resolveWebhookDestination(
  rawUrl: string
): Promise<{
  url: URL;
  address: ResolvedAddress;
}> {
  const normalizedUrl =
    validateWebhookUrlSyntax(rawUrl);

  const url = new URL(normalizedUrl);

  const hostname = url.hostname
    .replace(/^\[/, "")
    .replace(/\]$/, "");

  const family = isIP(hostname);

  const addresses = family
    ? [{ address: hostname, family }]
    : await lookup(hostname, {
        all: true,
        verbatim: true,
      });

  if (
    addresses.length === 0 ||
    addresses.some(
      (entry) => !isPublicAddress(entry.address)
    )
  ) {
    throw new Error(
      "Webhook destination is not a public IP address"
    );
  }

  const selected = addresses[0];

  if (
    !selected ||
    (selected.family !== 4 && selected.family !== 6)
  ) {
    throw new Error(
      "Unable to resolve webhook destination"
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
  const startedAt = Date.now();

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
          () => reject(new Error("Webhook request timed out")),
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
              resolve({
                statusCode: res.statusCode ?? 0,
                responseBody: Buffer.concat(chunks)
                  .toString("utf8"),
                durationMs: Date.now() - startedAt,
              });
            });

            res.on("error", reject);

            res.on("aborted", () => {
              reject(
                new Error("Webhook response aborted")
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
