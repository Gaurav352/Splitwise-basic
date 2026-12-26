import mongoose from "mongoose";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

const inviteSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    token: {
      type: String,
      required: true,
      unique: true
    },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "DECLINED"],
      default: "PENDING"
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + TWO_DAYS_MS)
    }
  },
  { timestamps: true }
);

inviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
inviteSchema.index(
  { group: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" }
  }
);

export const Invite = mongoose.model("Invite", inviteSchema);
