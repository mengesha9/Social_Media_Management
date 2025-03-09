import { z } from "zod"

// Twitter username validation schema
export const twitterUsernameSchema = z
  .string()
  .min(1, "Twitter username is required")
  .refine((value) => !value.includes("@"), {
    message: "Please remove the @ symbol from your Twitter username",
  })
  .refine((value) => !value.includes(" "), {
    message: "Twitter username cannot contain spaces",
  })

// Validate a single Twitter username
export const validateTwitterUsername = (
  username: string
): {
  valid: boolean
  error?: string
} => {
  const result = twitterUsernameSchema.safeParse(username)
  if (result.success) {
    return { valid: true }
  } else {
    return {
      valid: false,
      error: result.error.errors[0]?.message || "Invalid Twitter username",
    }
  }
}

// Export a custom Zod schema for a Twitter username array with max 1 entry
export const twitterAccountArraySchema = z
  .array(twitterUsernameSchema)
  .max(1, "Only one Twitter account is allowed")
  .optional()
