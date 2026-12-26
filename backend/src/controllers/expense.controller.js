import mongoose from "mongoose";
import { Expense } from "../models/expense.model.js";
import { calculateSplits } from "../services/split.service.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paiseToRupees, rupeesToPaise } from "../utils/money.js";

function serializeExpense(expense) {
  const obj = expense.toObject ? expense.toObject() : expense;
  return {
    ...obj,
    amount: paiseToRupees(obj.amountPaise),
    splits: obj.splits.map((s) => ({
      ...s,
      share: paiseToRupees(s.sharePaise)
    }))
  };
}

function getMemberIdSet(group) {
  return new Set(group.members.map((id) => String(id)));
}

export const createExpense = asyncHandler(async (req, res) => {
  const { title, description, category, amount, paidBy, splitType, splits, expenseDate } =
    req.body;

  const memberIds = getMemberIdSet(req.group);
  if (!memberIds.has(String(paidBy))) {
    throw new ApiError(400, "Payer must be a member of this group");
  }

  const amountPaise = rupeesToPaise(amount);
  const computedSplits = calculateSplits(amountPaise, splitType, splits, memberIds);

  const expense = await Expense.create({
    group: req.group._id,
    title,
    description,
    category,
    amountPaise,
    paidBy,
    createdBy: req.user._id,
    splitType,
    splits: computedSplits,
    expenseDate: expenseDate ? new Date(expenseDate) : new Date()
  });

  const populated = await Expense.findById(expense._id)
    .populate("paidBy", "name email")
    .populate("createdBy", "name email")
    .populate("splits.user", "name email");

  res.status(201).json({
    success: true,
    message: "Expense added successfully",
    data: { expense: serializeExpense(populated) }
  });
});

export const getGroupExpenses = asyncHandler(async (req, res) => {
  const filter = { group: req.group._id };
  if (req.query.category) {
    filter.category = String(req.query.category).toUpperCase();
  }

  const expenses = await Expense.find(filter)
    .populate("paidBy", "name email")
    .populate("createdBy", "name email")
    .populate("splits.user", "name email")
    .sort({ expenseDate: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    data: { expenses: expenses.map(serializeExpense) }
  });
});

export const getExpenseById = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, "Invalid expense ID");
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    group: req.group._id
  })
    .populate("paidBy", "name email")
    .populate("createdBy", "name email")
    .populate("splits.user", "name email");

  if (!expense) {
    throw new ApiError(404, "Expense not found");
  }

  res.status(200).json({
    success: true,
    data: { expense: serializeExpense(expense) }
  });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, "Invalid expense ID");
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    group: req.group._id
  });
  if (!expense) {
    throw new ApiError(404, "Expense not found");
  }

  const memberIds = getMemberIdSet(req.group);
  const { title, description, category, amount, paidBy, splitType, splits, expenseDate } =
    req.body;

  if (paidBy !== undefined) {
    if (!memberIds.has(String(paidBy))) {
      throw new ApiError(400, "Payer must be a member of this group");
    }
    expense.paidBy = paidBy;
  }

  if (title !== undefined) expense.title = title;
  if (description !== undefined) expense.description = description;
  if (category !== undefined) expense.category = category;
  if (expenseDate !== undefined) expense.expenseDate = new Date(expenseDate);

  const nextAmountPaise =
    amount !== undefined ? rupeesToPaise(amount) : expense.amountPaise;
  const nextSplitType = splitType !== undefined ? splitType : expense.splitType;

  const shouldRecalculate =
    amount !== undefined || splitType !== undefined || splits !== undefined;

  if (shouldRecalculate) {
    const splitInput =
      splits !== undefined
        ? splits
        : expense.splits.map((s) => ({
            userId: String(s.user),
            amount: paiseToRupees(s.sharePaise),
            percentage: s.percentage,
            shares: s.shares
          }));

    if (amount !== undefined && splits === undefined && nextSplitType === "EXACT") {
      throw new ApiError(
        400,
        "Please provide updated splits when changing amount of an EXACT split expense"
      );
    }

    expense.amountPaise = nextAmountPaise;
    expense.splitType = nextSplitType;
    expense.splits = calculateSplits(
      nextAmountPaise,
      nextSplitType,
      splitInput,
      memberIds
    );
  }

  await expense.save();

  const populated = await Expense.findById(expense._id)
    .populate("paidBy", "name email")
    .populate("createdBy", "name email")
    .populate("splits.user", "name email");

  res.status(200).json({
    success: true,
    message: "Expense updated successfully",
    data: { expense: serializeExpense(populated) }
  });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, "Invalid expense ID");
  }

  const deleted = await Expense.findOneAndDelete({
    _id: expenseId,
    group: req.group._id
  });
  if (!deleted) {
    throw new ApiError(404, "Expense not found");
  }

  res.status(200).json({
    success: true,
    message: "Expense deleted successfully"
  });
});
