import { Router } from "express";
import {
  addMember,
  createGroup,
  getGroupById,
  getMyGroups,
  removeMember
} from "../controllers/group.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { addMemberSchema, createGroupSchema } from "../validators/group.validator.js";

const router = Router();

router.use(requireAuth);

router.post("/", validate(createGroupSchema), createGroup);
router.get("/", getMyGroups);
router.get("/:groupId", requireGroupMember, getGroupById);
router.post("/:groupId/members", requireGroupMember, validate(addMemberSchema), addMember);
router.delete("/:groupId/members/:memberId", requireGroupMember, removeMember);

export default router;
