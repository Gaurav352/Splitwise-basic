import { z } from "zod";

export const createInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase()
});
