import { Expense } from "../models/expense.model.js";
import { calculateGroupBalances } from "./balance.service.js";
import { paiseToRupees } from "../utils/money.js";

export async function getGroupAnalytics(groupId, currentUserId) {
  const [{ group, balances }, expenses] = await Promise.all([
    calculateGroupBalances(groupId),
    Expense.find({ group: groupId })
      .populate("paidBy", "name email")
      .populate("splits.user", "name email")
      .sort({ expenseDate: 1 })
  ]);

  let totalExpensesPaise = 0;
  const categoryMap = new Map();
  const monthlyMap = new Map();
  const memberSpendingMap = new Map();

  for (const member of group.members) {
    const id = String(member._id);
    memberSpendingMap.set(id, {
      userId: id,
      name: member.name,
      email: member.email,
      totalPaidPaise: 0,
      totalSharePaise: 0
    });
  }

  const ensureMemberSpending = (userDoc) => {
    const id = String(userDoc._id || userDoc);
    if (!memberSpendingMap.has(id)) {
      memberSpendingMap.set(id, {
        userId: id,
        name: userDoc.name || "Former Member",
        email: userDoc.email || "",
        totalPaidPaise: 0,
        totalSharePaise: 0
      });
    }
    return memberSpendingMap.get(id);
  };

  for (const expense of expenses) {
    totalExpensesPaise += expense.amountPaise;

    const category = expense.category || "OTHER";
    const catEntry = categoryMap.get(category) || {
      category,
      totalPaise: 0,
      count: 0
    };
    catEntry.totalPaise += expense.amountPaise;
    catEntry.count += 1;
    categoryMap.set(category, catEntry);

    const date = new Date(expense.expenseDate || expense.createdAt);
    const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const monthEntry = monthlyMap.get(monthKey) || {
      month: monthKey,
      totalPaise: 0,
      count: 0
    };
    monthEntry.totalPaise += expense.amountPaise;
    monthEntry.count += 1;
    monthlyMap.set(monthKey, monthEntry);

    ensureMemberSpending(expense.paidBy).totalPaidPaise += expense.amountPaise;
    for (const split of expense.splits) {
      ensureMemberSpending(split.user).totalSharePaise += split.sharePaise;
    }
  }

  const categoryBreakdown = Array.from(categoryMap.values())
    .map((entry) => ({
      ...entry,
      total: paiseToRupees(entry.totalPaise),
      percentage:
        totalExpensesPaise > 0
          ? Number(((entry.totalPaise / totalExpensesPaise) * 100).toFixed(2))
          : 0
    }))
    .sort((a, b) => b.totalPaise - a.totalPaise);

  const monthlyExpenses = Array.from(monthlyMap.values())
    .map((entry) => ({
      ...entry,
      total: paiseToRupees(entry.totalPaise)
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  const individualSpending = Array.from(memberSpendingMap.values()).map((entry) => ({
    ...entry,
    totalPaid: paiseToRupees(entry.totalPaidPaise),
    totalShare: paiseToRupees(entry.totalSharePaise)
  }));

  const pendingBalances = balances.filter((b) => b.balancePaise !== 0);
  const myBalance = balances.find((b) => b.userId === String(currentUserId)) || null;

  return {
    groupId: String(group._id),
    groupName: group.name,
    expenseCount: expenses.length,
    totalExpensesPaise,
    totalExpenses: paiseToRupees(totalExpensesPaise),
    myBalance,
    individualSpending,
    categoryBreakdown,
    monthlyExpenses,
    pendingBalances
  };
}
