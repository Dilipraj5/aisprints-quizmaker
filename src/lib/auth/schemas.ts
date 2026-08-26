import { z } from "zod";

export const registerBodySchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  username: z.string().trim().min(1),
  email: z.string().trim().email(),
  passwordHash: z.string().min(1),
});

export const loginBodySchema = z.object({
  usernameOrEmail: z.string().trim().min(1),
  passwordHash: z.string().min(1),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
