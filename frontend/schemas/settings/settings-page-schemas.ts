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

export const securitySchema = z.object({
  currentPassword: z.string().min(1, { message: "Current password is required" }),
  password: passwordSchema,
  confirmPassword: passwordSchema,
})

export type SecuritySchemaType = z.infer<typeof securitySchema>
