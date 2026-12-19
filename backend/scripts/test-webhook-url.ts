
import assert from "node:assert/strict";

import {
  isPublicIp,
  validateWebhookUrlSyntax,
  validateWebhookUrl,
} from "../src/utils/webhook-url.js";

import { AppError } from "../src/utils/app-error.js";

async function main() {
  const blockedIps = [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:192.168.1.1",
  ];

  for (const ip of blockedIps) {
    assert.equal(isPublicIp(ip), false);
    console.log(`PASS: Restricted IP blocked: ${ip}`);
  }

  const publicIps = [
    "8.8.8.8",
    "1.1.1.1",
    "2606:4700:4700::1111",
  ];

  for (const ip of publicIps) {
    assert.equal(isPublicIp(ip), true);
    console.log(`PASS: Public IP accepted: ${ip}`);
  }

  const blockedUrls = [
    "not-a-url",
    "http://example.com/webhook",
    "ftp://example.com",
    "https://localhost",
    "https://localhost.",
    "https://127.0.0.1",
    "https://192.168.1.1",
    "https://169.254.169.254",
    "https://[::1]",
    "https://[::ffff:127.0.0.1]",
    "https://2130706433",
    "https://0x7f000001",
    "https://127.1",
    "https://service.internal",
    "https://device.local",
    "https://router.home.arpa",
    "https://example.com:8443",
    "https://user:password@example.com",
    "https://example.com/webhook#fragment",
  ];

  for (const url of blockedUrls) {
    assert.throws(
      () => validateWebhookUrlSyntax(url),
      (error: unknown) =>
        error instanceof AppError &&
        error.statusCode === 400 &&
        error.code === "INVALID_WEBHOOK_URL"
    );

    console.log(`PASS: Restricted URL blocked: ${url}`);
  }

  const validUrls = [
    "https://example.com/webhooks",
    "https://api.example.com/events",
    "https://example.com:443/webhook",
    "https://8.8.8.8/webhook",
  ];

  for (const url of validUrls) {
    assert.equal(
      validateWebhookUrlSyntax(url).protocol,
      "https:"
    );

    console.log(`PASS: Valid URL syntax: ${url}`);
  }

  // DNS validation without sending an HTTP request
  const resolved = await validateWebhookUrl(
    "https://example.com/webhook"
  );

  assert.equal(
    resolved,
    "https://example.com/webhook"
  );

  console.log("PASS: Public hostname DNS validation");

  console.log("\nAll webhook URL validation tests passed.");
}

main().catch((error) => {
  console.error("URL validation tests failed:", error);
  process.exitCode = 1;
});
