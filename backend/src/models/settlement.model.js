import mongoose from "mongoose";

const settlementSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true
    },
    fromUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    toUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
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
    note: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300
    },
    idempotencyKey: {
      type: String,
      trim: true
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    settledAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

settlementSchema.index(
  { group: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } }
  }
);
settlementSchema.index({ group: 1, settledAt: -1 });

export const Settlement = mongoose.model("Settlement", settlementSchema);
