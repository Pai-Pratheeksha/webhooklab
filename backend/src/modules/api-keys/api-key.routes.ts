import { Router } from "express";

import {
  create,
  list,
  revoke,
} from "./api-key.controller.js";

const router = Router({ mergeParams: true });

router.post("/", create);
router.get("/", list);
router.delete("/:keyId", revoke);

export default router;