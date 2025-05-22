import { Option } from "@/types/ui"
import { Arr } from "@/constants/user/onboarding-constants"

// Re-export the ARR options for the landing form
export const LANDING_ARR_OPTIONS = [
  { value: Arr.A, label: "Less than 250k" },
  { value: Arr.B, label: "250k - 500k" },
  { value: Arr.C, label: "500k - 1M" },
  { value: Arr.D, label: "1M - 5M" },
  { value: Arr.E, label: "More than 5M" },
] as Option[]

// Personal information field constants
export const LANDING_FORM_FIRST_NAME_PLACEHOLDER = "Enter your first name"
export const LANDING_FORM_LAST_NAME_PLACEHOLDER = "Enter your last name"
export const LANDING_FORM_WORK_EMAIL_PLACEHOLDER = "Enter your work email"

// Company information field constants
export const LANDING_FORM_COMPANY_NAME_PLACEHOLDER = "Enter your company name"
export const LANDING_FORM_JOB_TITLE_PLACEHOLDER = "Enter your job title"
export const LANDING_FORM_NOTE_PLACEHOLDER =
  "Please provide any additional information here"

// Field validation constants
export const LANDING_FORM_NAME_MAX_LENGTH = 50
export const LANDING_FORM_EMAIL_MAX_LENGTH = 100
export const LANDING_FORM_COMPANY_MAX_LENGTH = 100
export const LANDING_FORM_JOB_TITLE_MAX_LENGTH = 100
export const LANDING_FORM_NOTE_MAX_LENGTH = 500
