import { z } from "zod"
import {
  Arr,
  Acv,
  Ltv,
  ReferralSource,
} from "@/constants/user/onboarding-constants"
import {
  LANDING_FORM_NAME_MAX_LENGTH,
  LANDING_FORM_EMAIL_MAX_LENGTH,
  LANDING_FORM_COMPANY_MAX_LENGTH,
  LANDING_FORM_JOB_TITLE_MAX_LENGTH,
  LANDING_FORM_NOTE_MAX_LENGTH,
} from "@/constants/landing/landing-form-constants"

export const landingFormSchema = z.object({
  firstName: z
    .string()
    .min(1, { message: "First name is required" })
    .max(LANDING_FORM_NAME_MAX_LENGTH),
  lastName: z
    .string()
    .min(1, { message: "Last name is required" })
    .max(LANDING_FORM_NAME_MAX_LENGTH),
  workEmail: z
    .string()
    .email({ message: "Invalid email address" })
    .max(LANDING_FORM_EMAIL_MAX_LENGTH),
  companyName: z
    .string()
    .min(1, { message: "Company name is required" })
    .max(LANDING_FORM_COMPANY_MAX_LENGTH),
  jobTitle: z
    .string()
    .min(1, { message: "Job title is required" })
    .max(LANDING_FORM_JOB_TITLE_MAX_LENGTH),
  note: z
    .string()
    .min(1, { message: "Note is required" })
    .max(LANDING_FORM_NOTE_MAX_LENGTH),
})
