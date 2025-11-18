import { z } from "zod"

const behaviorEnum = z.enum(["auto", "approval", "disabled", ""])

export const configLoginSchema = z.object({
  username: z
    .string()
    .min(1, "Username is required")
    .max(28, "Username is too long for X")
    .refine((val) => !val.includes("@"), {
      message: "Don't include the '@' in your username",
    }),
  password: z.string().min(1, "Password is required").max(150, "Password is too long"),
  email: z
    .string()
    .email("Please enter a valid email")
    .min(1, "Email is required")
    .max(150, "Email is too long"),
})
