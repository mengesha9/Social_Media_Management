import { z } from "zod"
import { passwordSchema } from "../accounts/sign-up-schema"

const timezoneOptions = Intl.supportedValuesOf("timeZone")

export const personalUserInfoSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  email: z.string().min(1, { message: "Email is required" }).email({
    message: "Invalid email address",
  }),
  timezone: z.enum(timezoneOptions as [string, ...string[]], {
    message: "Invalid timezone",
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

export const securitySchema = z.object({
  currentPassword: z
    .string()
    .min(1, { message: "Current password is required" }),
  password: passwordSchema,
  confirmPassword: passwordSchema,
})

export type personalUserInfoSchemaType = z.infer<typeof personalUserInfoSchema>

export type SecuritySchemaType = z.infer<typeof securitySchema>
