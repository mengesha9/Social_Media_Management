import { z } from "zod"
import { passwordSchema } from "../accounts/sign-up-schema"

export const personalUserInfoSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  email: z.string().min(1, { message: "Email is required" }).email({
    message: "Invalid email address",
  }),
  // country: z.string(),
  // shareData: z.boolean(),
})

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })

export type personalUserInfoSchemaType = z.infer<typeof personalUserInfoSchema>
