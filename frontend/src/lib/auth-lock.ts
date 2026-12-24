const AUTH_LOCK_NAME = "webhooklab-auth-lock";

let pendingOperation: Promise<unknown> =
  Promise.resolve();

export function withAuthLock<T>(
  operation: () => Promise<T>
): Promise<T> {
  if (navigator.locks) {
    return navigator.locks.request(
      AUTH_LOCK_NAME,
      { mode: "exclusive" },
      operation
    );
  }

  const result = pendingOperation.then(operation);

  pendingOperation = result.then(
    () => undefined,
    () => undefined
  );

  return result;
}