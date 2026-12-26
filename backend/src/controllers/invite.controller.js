import crypto from "crypto";
import mongoose from "mongoose";
import { Invite } from "../models/invite.model.js";
import { Group } from "../models/group.model.js";
import { User } from "../models/user.model.js";
import { sendGroupInviteEmail } from "../services/mail.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export const createInvite = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const group = req.group;

  const existingUser = await User.findOne({ email }).select("_id");
  if (
    existingUser &&
    group.members.some((id) => String(id) === String(existingUser._id))
  ) {
    throw new ApiError(409, "This user is already a member of the group");
  }

  const now = new Date();
  const existingInvite = await Invite.findOne({
    group: group._id,
    email,
    status: "PENDING"
  });

  if (existingInvite) {
    if (existingInvite.expiresAt > now) {
      throw new ApiError(409, "A pending invite already exists for this email");
    }
    await Invite.deleteOne({ _id: existingInvite._id });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + TWO_DAYS_MS);

  const invite = await Invite.create({
    group: group._id,
    invitedBy: req.user._id,
    email,
    token,
    status: "PENDING",
    expiresAt
  });

  let emailResult = { sent: false };
  try {
    emailResult = await sendGroupInviteEmail({
      toEmail: email,
      groupName: group.name,
      inviterName: req.user.name,
      token,
      expiresAt
    });
  } catch (mailError) {
    console.error("Failed to send invite email:", mailError.message);
  }

  const populated = await Invite.findById(invite._id)
    .populate("group", "name description")
    .populate("invitedBy", "name email");

  res.status(201).json({
    success: true,
    message: emailResult.sent
      ? "Invitation sent successfully"
      : "Invitation created (SMTP not configured, check server logs for link)",
    data: {
      invite: populated,
      emailSent: emailResult.sent
    }
  });
});

export const getGroupInvites = asyncHandler(async (req, res) => {
  const invites = await Invite.find({
    group: req.group._id,
    status: "PENDING",
    expiresAt: { $gt: new Date() }
  })
    .populate("invitedBy", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: { invites }
  });
});

export const getMyInvites = asyncHandler(async (req, res) => {
  const invites = await Invite.find({
    email: req.user.email.toLowerCase(),
    status: "PENDING",
    expiresAt: { $gt: new Date() }
  })
    .populate("group", "name description members")
    .populate("invitedBy", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: { invites }
  });
});

export const acceptInvite = asyncHandler(async (req, res) => {
  const { inviteId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(inviteId)) {
    throw new ApiError(400, "Invalid invite ID");
  }

  const invite = await Invite.findById(inviteId);
  if (!invite) {
    throw new ApiError(404, "Invitation not found or has expired");
  }

  if (invite.expiresAt <= new Date()) {
    await Invite.deleteOne({ _id: invite._id });
    throw new ApiError(410, "Invitation has expired");
  }

  if (invite.status !== "PENDING") {
    throw new ApiError(400, "Invitation has already been processed");
  }

  if (invite.email.toLowerCase() !== req.user.email.toLowerCase()) {
    throw new ApiError(403, "This invitation was sent to a different email address");
  }

  const group = await Group.findById(invite.group);
  if (!group) {
    await Invite.deleteOne({ _id: invite._id });
    throw new ApiError(404, "Group no longer exists");
  }

  const alreadyMember = group.members.some(
    (id) => String(id) === String(req.user._id)
  );
  if (!alreadyMember) {
    group.members.push(req.user._id);
    await group.save();
  }

  await Invite.deleteOne({ _id: invite._id });

  const populatedGroup = await Group.findById(group._id)
    .populate("members", "name email")
    .populate("createdBy", "name email");

  res.status(200).json({
    success: true,
    message: `Joined ${group.name} successfully`,
    data: { group: populatedGroup }
  });
});

export const declineInvite = asyncHandler(async (req, res) => {
  const { inviteId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(inviteId)) {
    throw new ApiError(400, "Invalid invite ID");
  }

  const invite = await Invite.findById(inviteId);
  if (!invite) {
    throw new ApiError(404, "Invitation not found or has expired");
  }

  if (invite.email.toLowerCase() !== req.user.email.toLowerCase()) {
    throw new ApiError(403, "This invitation was sent to a different email address");
  }

  await Invite.deleteOne({ _id: invite._id });

  res.status(200).json({
    success: true,
    message: "Invitation declined"
  });
});

export const cancelInvite = asyncHandler(async (req, res) => {
  const { inviteId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(inviteId)) {
    throw new ApiError(400, "Invalid invite ID");
  }

  const deleted = await Invite.findOneAndDelete({
    _id: inviteId,
    group: req.group._id
  });
  if (!deleted) {
    throw new ApiError(404, "Invitation not found");
  }

  res.status(200).json({
    success: true,
    message: "Invitation cancelled"
  });
});
