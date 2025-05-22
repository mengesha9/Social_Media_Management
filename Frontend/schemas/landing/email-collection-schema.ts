import { z } from "zod"
import { EMAIL_COLLECTION_MAX_LENGTH } from "@/constants/landing/email-collection-constants"

export const emailCollectionSchema = z.object({
  email: z
    .string()
    .email({ message: "Invalid email address" })
    .max(EMAIL_COLLECTION_MAX_LENGTH),
})
