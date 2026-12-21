
import { z } from "zod";

export const replayDeliveryParamsSchema = z.object({
  projectId: z.uuid(),
  deliveryId: z.uuid(),
});

export const replayableStatuses = [
  "FAILED",
  "DEAD_LETTER",
] as const;
