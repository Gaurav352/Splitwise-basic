import { Router } from "express";
import { getGroupDashboardAnalytics } from "../controllers/analytics.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";

const router = Router();

router.use(requireAuth);

router.get(
  "/groups/:groupId/analytics",
  requireGroupMember,
  getGroupDashboardAnalytics
);

export default router;
