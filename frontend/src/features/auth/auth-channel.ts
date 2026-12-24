type AuthMessage = {
  type: "SIGNED_OUT" | "SESSION_CHANGED";
  revision: string;
};

const CHANNEL_NAME = "webhooklab-auth";
const REVISION_KEY = "webhooklab-auth-revision";

const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(CHANNEL_NAME)
    : null;

export function getAuthRevision(): string | null {
  return localStorage.getItem(REVISION_KEY);
}

export function broadcastAuthMessage(
  type: AuthMessage["type"]
): string {
  const revision = crypto.randomUUID();

  localStorage.setItem(REVISION_KEY, revision);

  channel?.postMessage({
    type,
    revision,
  });

  return revision;
}

export function subscribeToAuthMessages(
  listener: () => void
): () => void {
  const messageHandler = (
    event: MessageEvent<AuthMessage>
  ) => {
    const message = event.data;

    if (
      message?.type === "SIGNED_OUT" ||
      message?.type === "SESSION_CHANGED"
    ) {
      listener();
    }
  };

  const storageHandler = (event: StorageEvent) => {
    if (event.key === REVISION_KEY) {
      listener();
    }
  };

  channel?.addEventListener(
    "message",
    messageHandler
  );

  window.addEventListener(
    "storage",
    storageHandler
  );

  return () => {
    channel?.removeEventListener(
      "message",
      messageHandler
    );

    window.removeEventListener(
      "storage",
      storageHandler
    );
  };
}