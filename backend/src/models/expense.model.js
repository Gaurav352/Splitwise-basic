import mongoose from "mongoose";
import { EXPENSE_CATEGORIES, SPLIT_TYPES } from "../constants/enums.js";

const splitSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    sharePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "sharePaise must be an integer"
      }
    },
    percentage: {
      type: Number,
      min: 0,
      max: 100
    },
    shares: {
      type: Number,
      min: 0
    }
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: "OTHER"
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "amountPaise must be an integer"
      }
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    splitType: {
      type: String,
      enum: Object.values(SPLIT_TYPES),
      required: true
    },
    splits: {
      type: [splitSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one split participant is required"
      }
    },
    expenseDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, expenseDate: -1 });
expenseSchema.index({ group: 1, category: 1 });

export const Expense = mongoose.model("Expense", expenseSchema);
