import { Router } from "express";
import {
  getGroupBalances,
  getGroupSettlementSuggestions,
  getMySettlementSuggestions
} from "../controllers/balance.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/balances/me/suggestions", getMySettlementSuggestions);
router.get("/groups/:groupId/balances", requireGroupMember, getGroupBalances);
router.get(
  "/groups/:groupId/settlements/suggestions",
  requireGroupMember,
  getGroupSettlementSuggestions
);

export default router;
