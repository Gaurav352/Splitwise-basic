import mongoose from "mongoose";
import { Group } from "../models/group.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireGroupMember = asyncHandler(async (req, res, next) => {
  const { groupId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(groupId)) {
    throw new ApiError(400, "Invalid group ID");
  }

  const group = await Group.findById(groupId);
  if (!group) {
    throw new ApiError(404, "Group not found");
  }

  const isMember = group.members.some(
    (memberId) => String(memberId) === String(req.user._id)
  );
  if (!isMember) {
    throw new ApiError(403, "Access denied: you are not a member of this group");
  }

  req.group = group;
  next();
});
