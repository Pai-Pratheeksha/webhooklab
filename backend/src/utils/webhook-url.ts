
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

import { AppError } from "./app-error.js";

function invalidUrl(message: string): never {
  throw new AppError(
    400,
    message,
    "INVALID_WEBHOOK_URL"
  );
}

export function isPublicIp(address: string): boolean {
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

export function validateWebhookUrlSyntax(
  rawUrl: string
): URL {
  if (rawUrl.length > 2048) {
    invalidUrl("Webhook URL is too long");
  }

  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    invalidUrl("Invalid webhook URL");
  }

  if (url.protocol !== "https:") {
    invalidUrl("Webhook URL must use HTTPS");
  }

  if (url.username || url.password) {
    invalidUrl("URL credentials are not allowed");
  }

  if (url.hash) {
    invalidUrl("URL fragments are not allowed");
  }

  if (url.port && url.port !== "443") {
    invalidUrl("Only HTTPS port 443 is allowed");
  }

  const hostname = url.hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  ) {
    invalidUrl("Internal hostnames are not allowed");
  }

  if (isIP(hostname)) {
    if (!isPublicIp(hostname)) {
      invalidUrl("Non-public IP addresses are not allowed");
    }
  } else if (!hostname.includes(".")) {
    invalidUrl("A fully qualified hostname is required");
  }

  if (url.href.length > 2048) {
    invalidUrl("Normalized webhook URL is too long");
  }

  return url;
}

export async function validateWebhookUrl(
  rawUrl: string
): Promise<string> {
  const url = validateWebhookUrlSyntax(rawUrl);

  const hostname = url.hostname.replace(
    /^\[|\]$/g,
    ""
  );

  if (isIP(hostname)) {
    return url.href;
  }

  let addresses: Awaited<
    ReturnType<typeof resolveAddresses>
  >;

  try {
    addresses = await resolveAddresses(hostname);
  } catch {
    invalidUrl("Webhook hostname could not be resolved");
  }

  if (addresses.length === 0) {
    invalidUrl("Webhook hostname has no IP addresses");
  }

  for (const record of addresses) {
    if (!isPublicIp(record.address)) {
      invalidUrl(
        "Webhook hostname resolves to a non-public IP address"
      );
    }
  }

  return url.href;
}

async function resolveAddresses(hostname: string) {
  return lookup(hostname, {
    all: true,
    verbatim: true,
  });
}
