import { Option } from "@/types/ui"

export enum Arr {
  A = "LESS_250K",
  B = "250K_500K",
  C = "500K_1M",
  D = "1M_5M",
  E = "MORE_5M",
}

export enum Acv {
  A = "LESS_500",
  B = "500_1K",
  C = "1K_5K",
  D = "5K_10K",
  E = "10K_20K",
  F = "MORE_20K",
}

export enum Ltv {
  A = "LESS_1K",
  B = "1K_2K",
  C = "2K_5K",
  D = "5K_10K",
  E = "10K_20K",
  F = "MORE_20K",
}

export enum ReferralSource {
  EVENT = "IN_PERSON_EVENT",
  X = "X_TWITTER",
  LINKEDIN = "LINKEDIN",
  GOOGLE = "GOOGLE",
  EMAIL = "EMAIL",
  REFERRAL = "REFERRAL",
  OTHER = "OTHER",
}

export const ONBOARDING_ARR_OPTIONS = [
  { value: Arr.A, label: "Less than $250k" },
  { value: Arr.B, label: "$250k - $500k" },
  { value: Arr.C, label: "$500k - $1M" },
  { value: Arr.D, label: "$1M - $5M" },
  { value: Arr.E, label: "More than $5M" },
] as Option[]

export const ONBOARDING_ACV_OPTIONS = [
  { value: Acv.A, label: "Less than $500" },
  { value: Acv.B, label: "$500 - 1,000" },
  { value: Acv.C, label: "$1,000 - 5,000" },
  { value: Acv.D, label: "$5,000 - 10,000" },
  { value: Acv.E, label: "$10,000 - 20,000" },
  { value: Acv.F, label: "More than $20,000" },
] as Option[]

export const ONBOARDING_LTV_OPTIONS = [
  { value: Ltv.A, label: "Less than $1,000" },
  { value: Ltv.B, label: "$1,000 - 2,000" },
  { value: Ltv.C, label: "$2,000 - 5,000" },
  { value: Ltv.D, label: "$5,000 - 10,000" },
  { value: Ltv.E, label: "$10,000 - 20,000" },
  { value: Ltv.F, label: "More than $20,000" },
] as Option[]

export const ONBOARDING_REFERRAL_OPTIONS = [
  { value: ReferralSource.EVENT, label: "In-person event" },
  { value: ReferralSource.X, label: "X (Twitter)" },
  { value: ReferralSource.LINKEDIN, label: "LinkedIn" },
  { value: ReferralSource.GOOGLE, label: "Google" },
  { value: ReferralSource.EMAIL, label: "Email" },
  { value: ReferralSource.REFERRAL, label: "Referral" },
  { value: ReferralSource.OTHER, label: "Other" },
] as Option[]
