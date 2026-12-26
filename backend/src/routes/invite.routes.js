import { Router } from "express";
import {
  acceptInvite,
  cancelInvite,
  createInvite,
  declineInvite,
  getGroupInvites,
  getMyInvites
} from "../controllers/invite.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createInviteSchema } from "../validators/invite.validator.js";

const router = Router();

router.use(requireAuth);

router.get("/invites/me", getMyInvites);
router.post("/invites/:inviteId/accept", acceptInvite);
router.post("/invites/:inviteId/decline", declineInvite);

router.post(
  "/groups/:groupId/invites",
  requireGroupMember,
  validate(createInviteSchema),
  createInvite
);
router.get("/groups/:groupId/invites", requireGroupMember, getGroupInvites);
router.delete(
  "/groups/:groupId/invites/:inviteId",
  requireGroupMember,
  cancelInvite
);

export default router;
