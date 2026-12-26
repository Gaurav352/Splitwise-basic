import { z } from "zod";
import { EXPENSE_CATEGORIES, SPLIT_TYPES } from "../constants/enums.js";

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

const splitItemSchema = z.object({
  userId: objectIdString,
  amount: z.number().finite().nonnegative().optional(),
  percentage: z.number().finite().min(0).max(100).optional(),
  shares: z.number().finite().positive().optional()
});

const baseExpenseSchema = {
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().default(""),
  category: z.enum(EXPENSE_CATEGORIES).optional().default("OTHER"),
  amount: z.number().finite().positive(),
  paidBy: objectIdString,
  splitType: z.enum(Object.values(SPLIT_TYPES)),
  splits: z.array(splitItemSchema).min(1),
  expenseDate: z.string().datetime().optional()
};

export const createExpenseSchema = z.object(baseExpenseSchema);

export const updateExpenseSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  amount: z.number().finite().positive().optional(),
  paidBy: objectIdString.optional(),
  splitType: z.enum(Object.values(SPLIT_TYPES)).optional(),
  splits: z.array(splitItemSchema).min(1).optional(),
  expenseDate: z.string().datetime().optional()
});
