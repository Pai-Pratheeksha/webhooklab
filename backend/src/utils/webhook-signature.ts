
import { createHmac } from "node:crypto";

export function generateWebhookSignature(
  secret: string,
  timestamp: number,
  body: string
): string {
  const signedPayload = `${timestamp}.${body}`;

  const signature = createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");

  return `v1=${signature}`;
}
