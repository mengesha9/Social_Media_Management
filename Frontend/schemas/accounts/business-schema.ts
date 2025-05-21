import { z } from "zod"
import { Arr, Acv, Ltv, ReferralSource } from "@/constants/user/onboarding-constants"

// Helper function to validate currency values
const validateCurrencyAmount = (val: string) => {
    // Remove commas and currency symbols
    const cleanVal = val.replace(/[$,]/g, "")
    // Check if it's a valid number
    return !isNaN(Number(cleanVal))
  }
  

export const businessSchema = z.object({
  arr: z.nativeEnum(Arr, {
    message: "Annual recurring revenue is required",
  }),
  acv: z.nativeEnum(Acv, {
    message: "Average contract value is required",
  }),
  ltv: z.nativeEnum(Ltv, {
    message: "Lifetime value is required",
  }),
  referralSource: z.nativeEnum(ReferralSource, {
    message: "Please select how you heard about us",
  }).optional(),
})