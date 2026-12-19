
import { Router } from "express";

import {
  createEndpoint,
  listEndpoints,
  getEndpoint,
  updateEndpoint,
  deleteEndpoint,
} from "./endpoint.controller.js";

const router = Router({ mergeParams: true });

router.post("/", createEndpoint);
router.get("/", listEndpoints);
router.get("/:endpointId", getEndpoint);
router.patch("/:endpointId", updateEndpoint);
router.delete("/:endpointId", deleteEndpoint);

export default router;
