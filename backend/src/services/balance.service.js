import { Group } from "../models/group.model.js";
import { Expense } from "../models/expense.model.js";
import { Settlement } from "../models/settlement.model.js";
import { ApiError } from "../utils/ApiError.js";
import { paiseToRupees } from "../utils/money.js";

export async function calculateGroupBalances(groupId, session = null) {
  const groupQuery = Group.findById(groupId).populate("members", "name email");
  if (session) {
    groupQuery.session(session);
  }
  const group = await groupQuery;
  if (!group) {
    throw new ApiError(404, "Group not found");
  }

  const balanceMap = new Map();
  for (const member of group.members) {
    const id = String(member._id);
    balanceMap.set(id, {
      userId: id,
      name: member.name,
      email: member.email,
      balancePaise: 0
    });
  }

  const expenseQuery = Expense.find({ group: groupId }).select("amountPaise paidBy splits");
  const settlementQuery = Settlement.find({ group: groupId }).select("fromUser toUser amountPaise");

  if (session) {
    expenseQuery.session(session);
    settlementQuery.session(session);
  }

  const [expenses, settlements] = await Promise.all([expenseQuery, settlementQuery]);

  const ensureEntry = (userId) => {
    const id = String(userId);
    if (!balanceMap.has(id)) {
      balanceMap.set(id, {
        userId: id,
        name: "Former Member",
        email: "",
        balancePaise: 0
      });
    }
    return balanceMap.get(id);
  };

  for (const expense of expenses) {
    ensureEntry(expense.paidBy).balancePaise += expense.amountPaise;
    for (const split of expense.splits) {
      ensureEntry(split.user).balancePaise -= split.sharePaise;
    }
  }

  for (const settlement of settlements) {
    ensureEntry(settlement.fromUser).balancePaise += settlement.amountPaise;
    ensureEntry(settlement.toUser).balancePaise -= settlement.amountPaise;
  }

  const balances = Array.from(balanceMap.values()).map((entry) => ({
    ...entry,
    balance: paiseToRupees(entry.balancePaise),
    status:
      entry.balancePaise > 0
        ? "RECEIVE"
        : entry.balancePaise < 0
          ? "OWE"
          : "SETTLED"
  }));

  return { group, balances };
}
