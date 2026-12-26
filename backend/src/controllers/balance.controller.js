import { Group } from "../models/group.model.js";
import { calculateGroupBalances } from "../services/balance.service.js";
import {
  buildUserSettlementView,
  simplifyDebts
} from "../services/debtSimplification.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paiseToRupees } from "../utils/money.js";

export const getGroupBalances = asyncHandler(async (req, res) => {
  const { group, balances } = await calculateGroupBalances(req.group._id);
  const myBalance = balances.find((b) => b.userId === String(req.user._id)) || null;

  res.status(200).json({
    success: true,
    data: {
      groupId: String(group._id),
      groupName: group.name,
      balances,
      myBalance
    }
  });
});

export const getGroupSettlementSuggestions = asyncHandler(async (req, res) => {
  const { group, balances } = await calculateGroupBalances(req.group._id);
  const simplifiedTransactions = simplifyDebts(balances);
  const mySummary = buildUserSettlementView(simplifiedTransactions, req.user._id);

  res.status(200).json({
    success: true,
    data: {
      groupId: String(group._id),
      groupName: group.name,
      transactionCount: simplifiedTransactions.length,
      simplifiedTransactions,
      mySummary
    }
  });
});

export const getMySettlementSuggestions = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).select("_id name");

  const groupSuggestions = [];
  let totalToPayPaise = 0;
  let totalToReceivePaise = 0;

  for (const group of groups) {
    const { balances } = await calculateGroupBalances(group._id);
    const simplifiedTransactions = simplifyDebts(balances);
    const mySummary = buildUserSettlementView(simplifiedTransactions, req.user._id);

    totalToPayPaise += mySummary.totalToPayPaise;
    totalToReceivePaise += mySummary.totalToReceivePaise;

    groupSuggestions.push({
      groupId: String(group._id),
      groupName: group.name,
      simplifiedTransactions,
      mySummary
    });
  }

  const netBalancePaise = totalToReceivePaise - totalToPayPaise;

  res.status(200).json({
    success: true,
    data: {
      overall: {
        totalToPayPaise,
        totalToPay: paiseToRupees(totalToPayPaise),
        totalToReceivePaise,
        totalToReceive: paiseToRupees(totalToReceivePaise),
        netBalancePaise,
        netBalance: paiseToRupees(netBalancePaise),
        isSettled: totalToPayPaise === 0 && totalToReceivePaise === 0
      },
      groups: groupSuggestions
    }
  });
});
