import mongoose from "mongoose";
import { Group } from "../models/group.model.js";
import { User } from "../models/user.model.js";
import { Expense } from "../models/expense.model.js";
import { calculateGroupBalances } from "../services/balance.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const createGroup = asyncHandler(async (req, res) => {
  const { name, description, memberIds } = req.body;
  const uniqueIds = [...new Set([String(req.user._id), ...memberIds])];

  const users = await User.find({ _id: { $in: uniqueIds } }).select("_id");
  if (users.length !== uniqueIds.length) {
    throw new ApiError(400, "One or more member IDs do not exist");
  }

  const group = await Group.create({
    name,
    description,
    createdBy: req.user._id,
    members: uniqueIds
  });

  const populated = await Group.findById(group._id)
    .populate("members", "name email")
    .populate("createdBy", "name email");

  res.status(201).json({
    success: true,
    message: "Group created successfully",
    data: { group: populated }
  });
});

export const getMyGroups = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id })
    .populate("members", "name email")
    .populate("createdBy", "name email")
    .sort({ updatedAt: -1 });

  res.status(200).json({
    success: true,
    data: { groups }
  });
});

export const getGroupById = asyncHandler(async (req, res) => {
  const group = await Group.findById(req.group._id)
    .populate("members", "name email")
    .populate("createdBy", "name email");

  const expenseCount = await Expense.countDocuments({ group: group._id });

  res.status(200).json({
    success: true,
    data: { group, expenseCount }
  });
});

export const addMember = asyncHandler(async (req, res) => {
  const { userId, email } = req.body;

  const userToAdd = userId
    ? await User.findById(userId).select("_id name email")
    : await User.findOne({ email }).select("_id name email");

  if (!userToAdd) {
    throw new ApiError(404, "User not found");
  }

  const alreadyMember = req.group.members.some(
    (id) => String(id) === String(userToAdd._id)
  );
  if (alreadyMember) {
    throw new ApiError(409, "User is already a member of this group");
  }

  req.group.members.push(userToAdd._id);
  await req.group.save();

  const populated = await Group.findById(req.group._id)
    .populate("members", "name email")
    .populate("createdBy", "name email");

  res.status(200).json({
    success: true,
    message: "Member added successfully",
    data: { group: populated }
  });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new ApiError(400, "Invalid member ID");
  }

  const isMember = req.group.members.some(
    (id) => String(id) === String(memberId)
  );
  if (!isMember) {
    throw new ApiError(404, "Member not found in this group");
  }

  if (req.group.members.length <= 1) {
    throw new ApiError(400, "Cannot remove the last member of a group");
  }

  const { balances } = await calculateGroupBalances(req.group._id);
  const memberBalance = balances.find((b) => String(b.userId) === String(memberId));
  if (memberBalance && memberBalance.balancePaise !== 0) {
    throw new ApiError(
      400,
      "Cannot remove member with unsettled balance. Please settle all balances first."
    );
  }

  req.group.members = req.group.members.filter(
    (id) => String(id) !== String(memberId)
  );
  await req.group.save();

  const populated = await Group.findById(req.group._id)
    .populate("members", "name email")
    .populate("createdBy", "name email");

  res.status(200).json({
    success: true,
    message: "Member removed successfully",
    data: { group: populated }
  });
});
