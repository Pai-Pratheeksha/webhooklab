
import { Router } from "express";

import {
  listDeliveriesController,
  getDeliveryController,
  listDeliveryAttemptsController,
} from "./delivery.controller.js";

import { replayDeliveryController } from "./replay.controller.js";

const router = Router({ mergeParams: true });

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.get("/", listDeliveriesController);

router.get(
  "/:deliveryId/attempts",
  listDeliveryAttemptsController,
);

router.get(
  "/:deliveryId",
  getDeliveryController,
);

router.post(
  "/:deliveryId/replay",
  replayDeliveryController,
);

export default router;
