import mongoose from "mongoose";
import { Group } from "../models/group.model.js";
import { Settlement } from "../models/settlement.model.js";
import { calculateGroupBalances } from "../services/balance.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paiseToRupees, rupeesToPaise } from "../utils/money.js";

function serializeSettlement(settlement) {
  const obj = settlement.toObject ? settlement.toObject() : settlement;
  return {
    ...obj,
    amount: paiseToRupees(obj.amountPaise)
  };
}

export const createSettlement = asyncHandler(async (req, res) => {
  const { fromUser, toUser, amount, note, idempotencyKey, settledAt } = req.body;
  const amountPaise = rupeesToPaise(amount);
  const groupId = req.group._id;

  const memberIds = new Set(req.group.members.map((id) => String(id)));
  if (!memberIds.has(String(fromUser)) || !memberIds.has(String(toUser))) {
    throw new ApiError(400, "Both payer and receiver must be members of this group");
  }

  const session = await mongoose.startSession();
  let createdSettlement;

  try {
    await session.withTransaction(async () => {
      await Group.findOneAndUpdate(
        { _id: groupId },
        { $inc: { balanceVersion: 1 } },
        { new: true, session }
      );

      if (idempotencyKey) {
        const existing = await Settlement.findOne({
          group: groupId,
          idempotencyKey
        }).session(session);
        if (existing) {
          throw new ApiError(409, "Duplicate settlement request detected", {
            settlementId: existing._id
          });
        }
      }

      const { balances } = await calculateGroupBalances(groupId, session);
      const fromEntry = balances.find((b) => b.userId === String(fromUser));
      const toEntry = balances.find((b) => b.userId === String(toUser));

      const fromBalance = fromEntry ? fromEntry.balancePaise : 0;
      const toBalance = toEntry ? toEntry.balancePaise : 0;

      if (fromBalance >= 0) {
        throw new ApiError(400, "The selected payer does not owe money in this group");
      }

      if (toBalance <= 0) {
        throw new ApiError(400, "The selected receiver is not owed money in this group");
      }

      const maxAllowedPaise = Math.min(-fromBalance, toBalance);
      if (amountPaise > maxAllowedPaise) {
        throw new ApiError(
          400,
          `Settlement amount exceeds outstanding balance. Maximum allowed is ₹${paiseToRupees(maxAllowedPaise)}`
        );
      }

      const [settlement] = await Settlement.create(
        [
          {
            group: groupId,
            fromUser,
            toUser,
            amountPaise,
            note,
            idempotencyKey,
            recordedBy: req.user._id,
            settledAt: settledAt ? new Date(settledAt) : new Date()
          }
        ],
        { session }
      );

      createdSettlement = settlement;
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, "Duplicate settlement request detected");
    }
    throw error;
  } finally {
    await session.endSession();
  }

  const populated = await Settlement.findById(createdSettlement._id)
    .populate("fromUser", "name email")
    .populate("toUser", "name email")
    .populate("recordedBy", "name email");

  const { balances } = await calculateGroupBalances(groupId);

  res.status(201).json({
    success: true,
    message: "Settlement recorded successfully",
    data: {
      settlement: serializeSettlement(populated),
      balances
    }
  });
});

export const getGroupSettlements = asyncHandler(async (req, res) => {
  const settlements = await Settlement.find({ group: req.group._id })
    .populate("fromUser", "name email")
    .populate("toUser", "name email")
    .populate("recordedBy", "name email")
    .sort({ settledAt: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    data: {
      settlements: settlements.map(serializeSettlement)
    }
  });
});
