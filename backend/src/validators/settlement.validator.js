import { z } from "zod";

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID");

export const createSettlementSchema = z.object({
  fromUser: objectIdString,
  toUser: objectIdString,
  amount: z.number().finite().positive(),
  note: z.string().trim().max(300).optional().default(""),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
  settledAt: z.string().datetime().optional()
}).refine((data) => data.fromUser !== data.toUser, {
  message: "fromUser and toUser must be different users"
});
