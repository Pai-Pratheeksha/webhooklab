
import { Router } from "express";

import {
  listEventsController,
  getEventController,
} from "./event-query.controller.js";

const router = Router({ mergeParams: true });

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.get("/", listEventsController);

router.get("/:eventId", getEventController);

export default router;
