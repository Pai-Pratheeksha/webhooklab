import { Router } from "express";

import {
  authenticate,
} from "../../middleware/auth.middleware.js";

import {
  create,
  list,
  getById,
  getStatistics,
  update,
  remove,
} from "./project.controller.js";

import apiKeyRoutes from "../api-keys/api-key.routes.js";
import endpointRoutes from "../endpoints/endpoint.routes.js";
import deliveryRoutes from "../deliveries/delivery.routes.js";
import eventQueryRoutes from "../events/event-query.routes.js";

const router = Router();

router.use(authenticate);

router.use("/:projectId/api-keys", apiKeyRoutes);
router.use("/:projectId/endpoints", endpointRoutes);
router.use("/:projectId/deliveries", deliveryRoutes);
router.use("/:projectId/events", eventQueryRoutes);

router.get("/:projectId/statistics", getStatistics);

router.post("/", create);
router.get("/", list);
router.get("/:id", getById);
router.patch("/:id", update);
router.delete("/:id", remove);

export default router;