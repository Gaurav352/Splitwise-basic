import { Router } from "express";
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  getGroupExpenses,
  updateExpense
} from "../controllers/expense.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireGroupMember } from "../middlewares/groupAccess.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createExpenseSchema,
  updateExpenseSchema
} from "../validators/expense.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth, requireGroupMember);

router.post("/", validate(createExpenseSchema), createExpense);
router.get("/", getGroupExpenses);
router.get("/:expenseId", getExpenseById);
router.patch("/:expenseId", validate(updateExpenseSchema), updateExpense);
router.delete("/:expenseId", deleteExpense);

export default router;
