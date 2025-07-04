import { z } from "zod"

export const contactFormSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be less than 100 characters"),
  email: z
    .string()
    .email("Invalid email address")
    .min(1, "Email is required")
    .max(150, "Email must be less than 150 characters"),
  message: z
    .string()
    .min(1, "Message is required")
    .max(3000, "Message must be less than 3000 characters"),
})

export type ContactFormData = z.infer<typeof contactFormSchema>
