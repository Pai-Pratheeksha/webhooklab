import { createServer } from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";

const PORT = 5000;
const deliveryAttempts = new Map();

const SIGNING_SECRET = process.env.WEBHOOK_SIGNING_SECRET;

if (!SIGNING_SECRET) {
  throw new Error("WEBHOOK_SIGNING_SECRET is required");
}

function verifySignature(timestamp, body, signature) {
  if (
    typeof timestamp !== "string" ||
    typeof signature !== "string"
  ) {
    return false;
  }

  if (!/^\d{1,12}$/.test(timestamp)) {
    return false;
  }

  if (!/^v1=[a-f0-9]{64}$/.test(signature)) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);

  if (Math.abs(now - Number(timestamp)) > 300) {
    return false;
  }

  const expected = createHmac("sha256", SIGNING_SECRET)
    .update(`${timestamp}.${body}`, "utf8")
    .digest("hex");

  const received = signature.slice(3);

  return timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(received, "hex")
  );
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, {
      "Content-Type": "application/json",
    });

    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (req.method !== "POST" || req.url !== "/webhook") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > 512 * 1024) {
      res.writeHead(413);
      res.end("Payload too large");
      return;
    }

    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks).toString("utf8");

  const timestamp = req.headers["x-webhook-timestamp"];
  const signature = req.headers["x-webhook-signature"];

  if (!verifySignature(timestamp, body, signature)) {
    console.log("Webhook rejected: Invalid signature");

    res.writeHead(401, {
      "Content-Type": "application/json",
    });

    res.end(
      JSON.stringify({
        received: false,
        error: "Invalid webhook signature",
      })
    );

    return;
  }

  console.log("Webhook signature verified successfully");

  const deliveryId = req.headers["x-webhook-delivery-id"];
  const replayNumber = req.headers["x-webhook-replay-number"];

  let payload;

  try {
    payload = JSON.parse(body);
  } catch {
    res.writeHead(400);
    res.end("Invalid JSON");
    return;
  }

  // Simulate permanent failure on every delivery and replay.
  if (payload?.data?.simulateAlwaysFail === true) {
    console.log(
      `Simulating permanent failure (400), replay #${replayNumber}`
    );

    res.writeHead(400, {
      "Content-Type": "application/json",
    });

    res.end(
      JSON.stringify({
        received: false,
        error: "Simulated persistent permanent failure",
      })
    );

    return;
  }

  // Simulate retry exhaustion on every delivery and replay.
  if (payload?.data?.simulateAlwaysRetry === true) {
    console.log(
      `Simulating temporary failure (503), replay #${replayNumber}`
    );

    res.writeHead(503, {
      "Content-Type": "application/json",
    });

    res.end(
      JSON.stringify({
        received: false,
        error: "Simulated persistent temporary failure",
      })
    );

    return;
  }

  // Simulate permanent failure only on the original delivery.
  if (
    payload?.data?.simulatePermanentFailure === true &&
    replayNumber === "0"
  ) {
    console.log("Simulating permanent failure (400)");

    res.writeHead(400, {
      "Content-Type": "application/json",
    });

    res.end(
      JSON.stringify({
        received: false,
        error: "Simulated permanent failure",
      })
    );

    return;
  }

  // Simulate retry exhaustion only on the original delivery.
  if (
    payload?.data?.simulateRetryExhaustion === true &&
    replayNumber === "0"
  ) {
    console.log("Simulating persistent temporary failure (503)");

    res.writeHead(503, {
      "Content-Type": "application/json",
    });

    res.end(
      JSON.stringify({
        received: false,
        error: "Simulated persistent temporary failure",
      })
    );

    return;
  }

  // Simulate two temporary failures before succeeding.
  if (
    payload?.data?.simulateFailure === true &&
    typeof deliveryId === "string"
  ) {
    const attempts =
      (deliveryAttempts.get(deliveryId) ?? 0) + 1;

    if (attempts <= 2) {
      deliveryAttempts.set(deliveryId, attempts);

      console.log(
        `Simulating temporary failure: attempt ${attempts}, replay #${replayNumber}`
      );

      res.writeHead(503, {
        "Content-Type": "application/json",
      });

      res.end(
        JSON.stringify({
          received: false,
          error: "Simulated temporary failure",
        })
      );

      return;
    }

    deliveryAttempts.delete(deliveryId);
  }

  console.log("\n========== WEBHOOK RECEIVED ==========");

  console.log("Event ID:", req.headers["x-webhook-id"]);

  console.log("Delivery ID:", deliveryId);

  console.log("Replay Number:", replayNumber);

  console.log("Attempt:", req.headers["x-webhook-attempt"]);

  console.log("Payload:", body);

  console.log("======================================\n");

  res.writeHead(200, {
    "Content-Type": "application/json",
  });

  res.end(
    JSON.stringify({
      received: true,
    })
  );
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `Webhook receiver running at http://127.0.0.1:${PORT}`
  );
});