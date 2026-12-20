
import { Router } from "express";
import { requireApiKey } from "../../middleware/api-key.middleware.js";
import { createEvent } from "./event.controller.js";

const router = Router();

router.post("/", requireApiKey, createEvent);

export default router;
