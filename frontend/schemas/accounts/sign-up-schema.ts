import { z } from "zod"

export const passwordSchema = z
  .string({ message: "Password required" })
  .min(8, { message: "Password must be at least 8 characters" })
  .regex(/[A-Z]/, {
    message: "Password must contain at least one capital letter",
  })
  .regex(/[0-9]/, { message: "Password must contain at least one number" })
  .regex(/[^A-Za-z0-9]/, {
    message: "Password must contain at least one special character",
  })

export const signUpSchema = z.object({
  fullName: z.string().min(2, { message: "Name required" }),
  email: z.string().email({ message: "Email address required" }),
  password: passwordSchema,
  termsAndPrivacyAccepted: z.boolean().refine((val) => val === true, {
    message:
      "Please accept the terms of service and privacy policy to create an account and use Persona by Squib.",
  }),
})

export const updatePasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string().min(1, { message: "Confirm password required" }),
})
