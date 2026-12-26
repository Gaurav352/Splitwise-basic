import { z } from "zod";

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID");

export const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().default(""),
  memberIds: z.array(objectIdString).optional().default([])
});

export const addMemberSchema = z.object({
  userId: objectIdString.optional(),
  email: z.string().trim().email().toLowerCase().optional()
}).refine((data) => Boolean(data.userId || data.email), {
  message: "Either userId or email is required"
});
