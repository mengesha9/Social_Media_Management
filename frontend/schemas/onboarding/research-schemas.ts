import { researchGoalsCheckboxItems } from "@/features/NEW_onboarding/research/steps/goals-research"
import { InferSelectModel, onboardingTable } from "@squib/db"
import { z } from "zod"

export const researchLocalStorageSchema = z.object({
  userId: z.string().optional(),
  personalOrBrand: z.enum(["personal", "brand", ""]),
  name: z.string().max(100, "Name must be less than 100 characters"),
  shortDescription: z
    .string()
    .max(400, "Short description must be less than 400 characters"),
  background: z
    .string()
    .max(400, "Background must be less than 400 characters"),
  serviceDescription: z
    .string()
    .max(400, "Service description must be less than 400 characters"),
  location: z.string().max(100, "Location must be less than 100 characters"),
  industry: z.string().max(100, "Industry must be less than 100 characters"),
  overallGoals: z.array(
    z.enum(
      researchGoalsCheckboxItems.map((item) => item.value) as [
        string,
        ...string[],
      ]
    )
  ),
  audienceTarget: z
    .string()
    .max(400, "Audience target must be less than 400 characters"),
  targetFunnel: z
    .string()
    .max(400, "Target funnel must be less than 400 characters"),
  accountGrowthGoals: z
    .string()
    .max(400, "Account growth goals must be less than 400 characters"),
  productDescription: z
    .string()
    .max(400, "Product description must be less than 400 characters"),
  productValueProposition: z
    .string()
    .max(400, "Product value proposition must be less than 400 characters"),
  promotionalMessage: z
    .string()
    .max(400, "Promotional message must be less than 400 characters"),
  brandAwarenessFeatures: z
    .string()
    .max(400, "Brand awareness features must be less than 400 characters"),
  additionalGoals: z
    .string()
    .max(400, "Additional goals must be less than 400 characters"),

  phrases: z.array(
    z
      .string()
      .min(1, "Phrase is required")
      .max(255, "Phrase must be less than 255 characters")
  ),

  // personality sliders
  humorScale: z.number().min(0).max(100), // 0 = no humor, 100 = comedian
  sarcasmScale: z.number().min(0).max(100), // 0 = no sarcasm, 100 = sarcastic
  imaginationScale: z.number().min(0).max(100), // 0 = facts only, no imagination, 100 = creative
  optimismScale: z.number().min(0).max(100), // 0 = a true cynic, 100 = very optimistic
  empathyScale: z.number().min(0).max(100), // 0 = objective, 100 = deeply empathetic
  humilityScale: z.number().min(0).max(100), // 0 = arrogant, 100 = humble

  // written language sliders
  languageFormalityScale: z.number().min(0).max(100), // 0 = casual slang, 100 = extremely formal
  languageConcisionScale: z.number().min(0).max(100), // 0 = verbose, 100 = concise
  languageComplexityScale: z.number().min(0).max(100), // 0 = simple, 100 = complex
  languageEmojiScale: z.number().min(0).max(100), // 0 = no emojis, 100 = emoji-heavy

  typicalPostLength: z.enum(["short", "medium", "long", "no-preference", ""]),

  additionalVoiceInfo: z
    .string()
    .max(400, "Additional voice info must be less than 400 characters"),

  // references
  mainTwitterAccount: z
    .string()
    .max(28, "X usernames are less than 28 characters")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
      "X usernames can only contain letters, numbers, and underscores"
    ),
  otherTwitterAccounts: z.array(
    z
      .string()
      .min(1, "X username is required")
      .max(28, "X usernames are less than 28 characters")
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
        "X usernames can only contain letters, numbers, and underscores"
      )
  ),
  websites: z.array(z.string().url().min(1, "Website is required")),
  additionalReferencesInfo: z
    .string()
    .max(400, "Additional references info must be less than 400 characters"),
})

export const researchBasicInformationSchema = z.object({
  personalOrBrand: z
    .enum(["personal", "brand", ""])
    .refine((val) => val !== "", {
      message: "Personal or brand is required",
    }),
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be less than 100 characters"),
  shortDescription: z
    .string()
    .max(400, "Short description must be less than 400 characters"),

  background: z
    .string()
    .max(400, "Background must be less than 400 characters"),

  serviceDescription: z
    .string()
    .max(400, "Service description must be less than 400 characters"),

  location: z.string().max(100, "Location must be less than 100 characters"),
  industry: z.string().max(100, "Industry must be less than 100 characters"),
})

export const researchGoalsSchema = z.object({
  overallGoals: z
    .array(
      z.enum(
        researchGoalsCheckboxItems.map((item) => item.value) as [
          string,
          ...string[],
        ]
      )
    )
    .min(1, "At least one goal must be selected"),

  audienceTarget: z
    .string()
    .max(400, "Audience target must be less than 400 characters"), // describe the audience you want to target
  targetFunnel: z
    .string()
    .max(400, "Target funnel must be less than 400 characters"),
  accountGrowthGoals: z
    .string()
    .max(400, "Account growth goals must be less than 400 characters"),
  productDescription: z
    .string()
    .max(400, "Product description must be less than 400 characters"),
  productValueProposition: z
    .string()
    .max(400, "Product value must be less than 400 characters"),
  promotionalMessage: z
    .string()
    .max(400, "Promotional message must be less than 400 characters"),
  brandAwarenessFeatures: z
    .string()
    .max(400, "Brand awareness features must be less than 400 characters"),
  additionalGoals: z
    .string()
    .max(400, "Additional goals must be less than 400 characters"),
})

export const researchVoiceAndToneSchema = z.object({
  phrases: z.array(
    z
      .string()
      .min(1, "Phrase is required")
      .max(255, "Phrase must be less than 255 characters")
  ),

  // personality sliders
  humorScale: z.number().min(0).max(100), // 0 = no humor, 100 = comedian
  sarcasmScale: z.number().min(0).max(100), // 0 = no sarcasm, 100 = sarcastic
  imaginationScale: z.number().min(0).max(100), // 0 = facts only, no imagination, 100 = creative
  optimismScale: z.number().min(0).max(100), // 0 = a true cynic, 100 = very optimistic
  empathyScale: z.number().min(0).max(100), // 0 = objective, 100 = deeply empathetic
  humilityScale: z.number().min(0).max(100), // 0 = arrogant, 100 = humble

  // written language sliders
  languageFormalityScale: z.number().min(0).max(100), // 0 = casual slang, 100 = extremely formal
  languageConcisionScale: z.number().min(0).max(100), // 0 = verbose, 100 = concise
  languageComplexityScale: z.number().min(0).max(100), // 0 = simple, 100 = complex
  languageEmojiScale: z.number().min(0).max(100), // 0 = no emojis, 100 = emoji-heavy

  typicalPostLength: z
    .enum(["short", "medium", "long", "no-preference", ""])
    .refine((val) => val !== "", {
      message: "Typical post length is required",
    }),

  additionalVoiceInfo: z
    .string()
    .max(400, "Additional voice info must be less than 400 characters"),
})

export const researchReferencesSchema = z.object({
  mainTwitterAccount: z
    .string()
    .max(28, "X usernames are less than 28 characters")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
      "X usernames can only contain letters, numbers, and underscores"
    ),
  otherTwitterAccounts: z.array(
    z
      .string()
      .min(1, "X username is required")
      .max(28, "must be less than 28 characters")
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
        "must contain only letters, numbers, and underscores"
      )
  ),
  websites: z.array(
    z
      .string()
      .url({ message: "is an invalid URL" })
      .min(1, "Website is required")
  ),
  additionalReferencesInfo: z
    .string()
    .max(400, "Additional references info must be less than 400 characters"),
})

export const researchFullSchema = researchBasicInformationSchema
  .merge(researchGoalsSchema)
  .merge(researchVoiceAndToneSchema)
  .merge(researchReferencesSchema)

// Type assertion to ensure database schema matches zod schema
// This will be imported from the frontend research schemas
type OnboardingSelectType = InferSelectModel<typeof onboardingTable>

// hover this to see if the schema matches the database schema
type _AssertSchemaMatch =
  z.infer<typeof researchFullSchema> extends Omit<
    OnboardingSelectType,
    "id" | "userId" | "twitterCredentials" | "createdAt" | "updatedAt"
  >
    ? true
    : false
