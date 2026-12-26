import { Router } from "express";
import {
  createSettlement,
  getGroupSettlements
} from "../controllers/settlement.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createSettlementSchema } from "../validators/settlement.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth, requireGroupMember);

router.post("/", validate(createSettlementSchema), createSettlement);
router.get("/", getGroupSettlements);

export default router;
