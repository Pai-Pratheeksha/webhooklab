import { prisma } from "../../config/prisma.js";
import { logger } from "../../config/logger.js";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

const SESSION_RETENTION_MS =
  7 * 24 * 60 * 60 * 1000;

export async function cleanupExpiredSessions(): Promise<number> {
  const cutoff = new Date(
    Date.now() - SESSION_RETENTION_MS
  );

  const result = await prisma.authSession.deleteMany({
    where: {
      OR: [
        {
          expiresAt: {
            lte: cutoff,
          },
        },
        {
          revokedAt: {
            lte: cutoff,
          },
        },
      ],
    },
  });

  return result.count;
}

export function startAuthSessionCleanup() {
  let stopped = false;

  let timer: ReturnType<typeof setTimeout> | undefined;

  let running: Promise<void> | null = null;

  function runCleanup(): void {
    if (stopped || running) {
      return;
    }

    running = cleanupExpiredSessions()
      .then((deletedCount) => {
        logger.info(
          { deletedCount },
          "Auth session cleanup completed"
        );
      })
      .catch((error: unknown) => {
        logger.error(
          {
            errorName:
              error instanceof Error
                ? error.name
                : "UnknownError",
          },
          "Auth session cleanup failed"
        );
      })
      .finally(() => {
        running = null;

        if (!stopped) {
          timer = setTimeout(
            runCleanup,
            CLEANUP_INTERVAL_MS
          );

          timer.unref();
        }
      });
  }

  runCleanup();

  return async function stopCleanup(): Promise<void> {
    stopped = true;

    if (timer !== undefined) {
      clearTimeout(timer);
    }

    if (running) {
      await running;
    }
  };
}