import researchGoalsCheckboxItems from "@/types/onboarding-goal-object"
import { z } from "zod"

// Normalize URLs by adding https:// if missing
export const normalizeUrl = (url: string): string => {
  if (!url || url.trim() === "") return url
  const trimmed = url.trim()
  // If already has a protocol, return as-is
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  // Add https:// prefix
  return `https://${trimmed}`
}

// for file uploads
export const MAX_FILE_SIZE = 250 * 1024 * 1024 // 250MB
export const MAX_FILE_COUNT = 10
export const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  // "image/png": [".png"],
  // "image/jpeg": [".jpg", ".jpeg"],
  // "image/gif": [".gif"],
}

export const fileSchema = z
  .instanceof(File)
  .refine(
    (file) => file.size <= MAX_FILE_SIZE,
    `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
  )
  .refine(
    (file) => {
      const acceptedTypes = Object.keys(ACCEPTED_FILE_TYPES)
      return acceptedTypes.includes(file.type)
    },
    `File type not accepted. Accepted types: ${Object.keys(ACCEPTED_FILE_TYPES).join(", ")}`,
  )

// Individual item validation schemas for reuse in ArrayInput components
export const twitterUsernameSchema = z
  .string()
  .min(1, "X username is required")
  .max(28, "must be less than 28 characters")
  .refine(
    (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
    "must contain only letters, numbers, and underscores",
  )

export const websiteSchema = z
  .string()
  .min(1, "Website is required")
  .transform(normalizeUrl)
  .pipe(
    z.string().url({
      message: "is an invalid URL. Please enter a valid website address.",
    }),
  )

export const phraseSchema = z
  .string()
  .min(1, "Phrase is required")
  .max(255, "Phrase must be less than 255 characters")

export const researchLocalStorageSchema = z.object({
  userId: z.string().optional(),
  personalOrBrand: z.enum(["personal", "brand", ""]),
  name: z.string().max(100, "Name must be less than 100 characters"),
  shortDescription: z.string().max(2000, "Short description must be less than 2000 characters"),
  background: z.string().max(2000, "Background must be less than 2000 characters"),
  serviceDescription: z.string().max(2000, "Service description must be less than 2000 characters"),
  location: z.string().max(100, "Location must be less than 100 characters"),
  industry: z.string().max(100, "Industry must be less than 100 characters"),

  // LinkedIn-specific professional fields
  professionalTitle: z.string().max(200, "Professional title must be less than 200 characters"),
  companyOrOrganization: z
    .string()
    .max(200, "Company or organization must be less than 200 characters"),
  yearsOfExperience: z.string().max(100, "Years of experience must be less than 100 characters"),

  overallGoals: z.array(
    z.enum(researchGoalsCheckboxItems.map((item) => item.value) as [string, ...string[]]),
  ),
  audienceTarget: z.string().max(2000, "Audience target must be less than 2000 characters"),
  targetFunnel: z.string().max(2000, "Target funnel must be less than 2000 characters"),
  accountGrowthGoals: z
    .string()
    .max(2000, "Account growth goals must be less than 2000 characters"),
  productDescription: z.string().max(2000, "Product description must be less than 2000 characters"),
  productValueProposition: z
    .string()
    .max(2000, "Product value proposition must be less than 2000 characters"),
  brandAwarenessFeatures: z
    .string()
    .max(2000, "Brand awareness features must be less than 2000 characters"),
  additionalGoals: z.string().max(2000, "Additional goals must be less than 2000 characters"),

  // LinkedIn-specific goals fields
  thoughtLeadershipFocus: z
    .string()
    .max(2000, "Thought leadership focus must be less than 2000 characters"),
  professionalObjectives: z
    .string()
    .max(2000, "Professional objectives must be less than 2000 characters"),
  contentStrategy: z.string().max(2000, "Content strategy must be less than 2000 characters"),

  phrases: z.array(phraseSchema),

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
    .array(z.number().min(8).max(600))
    .length(2, "Must provide a min and max post length")
    .refine(([min, max]) => min < max, "Minimum post length must be less than maximum"),
  typicalReplyLength: z
    .array(z.number().min(8).max(500))
    .length(2, "Must provide a min and max reply length")
    .refine(([min, max]) => min < max, "Minimum reply length must be less than maximum")
    .optional(),

  additionalVoiceInfo: z
    .string()
    .max(2000, "Additional voice info must be less than 2000 characters"),

  // LinkedIn-specific voice fields (optional)
  communicationApproach: z
    .string()
    .max(2000, "Communication approach must be less than 2000 characters")
    .optional(),
  professionalTone: z
    .string()
    .max(2000, "Professional tone must be less than 2000 characters")
    .optional(),
  contentTypes: z.string().max(2000, "Content types must be less than 2000 characters").optional(),

  // Reddit-specific fields
  targetSubreddits: z.array(z.string()).optional(),
  sortBy: z.enum(["hot", "new", "top", "rising"]).optional(),
  avoidNSFW: z.boolean().optional(),
  engagementLevel: z.enum(["low", "medium", "high"]).optional(),
  postsMode: z.enum(["off", "approval", "auto"]).optional(),
  postsMaxPerWeek: z.number().min(0).max(100).optional(),
  commentsMode: z.enum(["off", "approval", "auto"]).optional(),
  commentsMaxPerWeek: z.number().min(0).max(500).optional(),
  upvotesMode: z.enum(["off", "approval", "auto"]).optional(),
  upvotesMaxPerWeek: z.number().min(0).max(1000).optional(),
  upvotesEnabled: z.boolean().optional(),

  // references
  mainTwitterAccount: z
    .string()
    .max(28, "X usernames are less than 28 characters")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
      "X usernames can only contain letters, numbers, and underscores",
    ),
  otherTwitterAccounts: z.array(
    z
      .string()
      .min(1, "X username is required")
      .max(28, "X usernames are less than 28 characters")
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
        "X usernames can only contain letters, numbers, and underscores",
      ),
  ),
  linkedinUrl: z
    .string()
    .transform((val) => (val === "" ? val : normalizeUrl(val)))
    .pipe(
      z.string().refine((val) => {
        if (val === "") return true
        const urlPattern = /^https?:\/\/(www\.)?linkedin\.com\/.+/i
        return urlPattern.test(val)
      }, "Please enter a valid LinkedIn URL (e.g. linkedin.com/in/yourprofile)"),
    ),
  websites: z.array(websiteSchema),
  referenceFiles: z
    .array(
      z.union([
        fileSchema,
        z.object({
          name: z.string(),
          path: z.string(),
          size: z.number(),
        }),
      ]),
    )
    .max(MAX_FILE_COUNT, `Maximum ${MAX_FILE_COUNT} files allowed`),
  additionalReferencesInfo: z
    .string()
    .max(2000, "Additional references info must be less than 2000 characters"),

  // LinkedIn-specific reference fields
  linkedinInfluencers: z
    .string()
    .max(2000, "LinkedIn influencers must be less than 2000 characters"),
  peopleToEmulate: z.string().max(2000, "People to emulate must be less than 2000 characters"),
  competitors: z.string().max(2000, "Competitors must be less than 2000 characters"),
})

export const researchBasicInformationSchema = z.object({
  personalOrBrand: z.enum(["personal", "brand"]),
  name: z.string().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  shortDescription: z
    .string()
    .min(1, "Short description must be less than 2000 characters")
    .max(2000, "Short Description must be less than 2000 characters."),

  background: z.string().max(2000, "Background must be less than 2000 characters"),

  serviceDescription: z.string().max(2000, "Service description must be less than 2000 characters"),

  location: z.string().max(100, "Location must be less than 100 characters"),
  industry: z.string().max(100, "Industry must be less than 100 characters"),

  // LinkedIn-specific professional fields
  professionalTitle: z.string().max(200, "Professional title must be less than 200 characters"),
  companyOrOrganization: z
    .string()
    .max(200, "Company or organization must be less than 200 characters"),
  yearsOfExperience: z.string().max(100, "Years of experience must be less than 100 characters"),
})

export const researchGoalsSchema = z.object({
  overallGoals: z
    .array(z.enum(researchGoalsCheckboxItems.map((item) => item.value) as [string, ...string[]]))
    .min(1, "At least one goal must be selected"),

  audienceTarget: z.string().max(2000, "Audience target must be less than 2000 characters"), // describe the audience you want to target
  targetFunnel: z.string().max(2000, "Target funnel must be less than 2000 characters"),
  accountGrowthGoals: z
    .string()
    .max(2000, "Account growth goals must be less than 2000 characters"),
  productDescription: z.string().max(2000, "Product description must be less than 2000 characters"),
  productValueProposition: z.string().max(2000, "Product value must be less than 2000 characters"),
  brandAwarenessFeatures: z
    .string()
    .max(2000, "Brand awareness features must be less than 2000 characters"),
  additionalGoals: z.string().max(2000, "Additional goals must be less than 2000 characters"),

  // LinkedIn-specific goals fields
  thoughtLeadershipFocus: z
    .string()
    .max(2000, "Thought leadership focus must be less than 2000 characters"),
  professionalObjectives: z
    .string()
    .max(2000, "Professional objectives must be less than 2000 characters"),
  contentStrategy: z.string().max(2000, "Content strategy must be less than 2000 characters"),
})

// Base voice schema with common fields
const baseVoiceSchema = z.object({
  phrases: z.array(phraseSchema),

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
    .array(z.number().min(8).max(600))
    .length(2, "Must provide a min and max post length")
    .refine(([min, max]) => min < max, "Minimum post length must be less than maximum"),
  typicalReplyLength: z
    .array(z.number().min(8).max(500))
    .length(2, "Must provide a min and max reply length")
    .refine(([min, max]) => min < max, "Minimum reply length must be less than maximum"),

  additionalVoiceInfo: z
    .string()
    .max(2000, "Additional voice info must be less than 2000 characters"),

  // LinkedIn-specific voice fields (optional)
  communicationApproach: z
    .string()
    .max(2000, "Communication approach must be less than 2000 characters")
    .optional(),
  professionalTone: z
    .string()
    .max(2000, "Professional tone must be less than 2000 characters")
    .optional(),
  contentTypes: z.string().max(2000, "Content types must be less than 2000 characters").optional(),
  commentStyle: z.string().max(2000, "Comment style must be less than 2000 characters").optional(),
  storytellingApproach: z
    .string()
    .max(2000, "Storytelling approach must be less than 2000 characters")
    .optional(),
  thoughtLeadershipStyle: z
    .string()
    .max(2000, "Thought leadership style must be less than 2000 characters")
    .optional(),
})

// Twitter-specific voice schema (includes reply length)
const twitterVoiceSchema = baseVoiceSchema.extend({
  typicalReplyLength: z
    .array(z.number().min(8).max(500))
    .length(2, "Must provide a min and max reply length")
    .refine(([min, max]) => min < max, "Minimum reply length must be less than maximum")
    .optional(),
})

const linkedinVoiceSchema = baseVoiceSchema.extend({
  typicalReplyLength: z
    .array(z.number().min(10).max(200))
    .length(2, "Must provide a min and max reply length")
    .refine(([min, max]) => min < max, "Minimum reply length must be less than maximum")
    .optional(),
})

// Platform-agnostic schema for backward compatibility
export const researchVoiceAndToneSchema = twitterVoiceSchema

// Platform-specific schemas
export const getVoiceSchemaForPlatform = (platform: "twitter" | "linkedin" | "reddit") => {
  // Reddit uses the same schema as Twitter (includes reply length)
  return platform === "linkedin" ? linkedinVoiceSchema : twitterVoiceSchema
}

export const researchReferencesSchema = z.object({
  mainTwitterAccount: z
    .string()
    .max(28, "X usernames are less than 28 characters")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_]+$/.test(val),
      "X usernames can only contain letters, numbers, and underscores",
    ),
  otherTwitterAccounts: z.array(twitterUsernameSchema),
  websites: z.array(websiteSchema),
  referenceFiles: z
    .array(
      z.union([
        fileSchema,
        z.object({
          name: z.string(),
          path: z.string(),
          size: z.number(),
        }),
      ]),
    )
    .max(MAX_FILE_COUNT, `Maximum ${MAX_FILE_COUNT} files allowed`),
  linkedinUrl: z
    .string()
    .transform((val) => (val === "" ? val : normalizeUrl(val)))
    .pipe(
      z.string().refine((val) => {
        if (val === "") return true
        const urlPattern = /^https?:\/\/(www\.)?linkedin\.com\/.+/i
        return urlPattern.test(val)
      }, "Please enter a valid LinkedIn URL (e.g. linkedin.com/in/yourprofile)"),
    ),
  additionalReferencesInfo: z
    .string()
    .max(2000, "Additional references info must be less than 2000 characters"),

  // LinkedIn-specific fields
  linkedinInfluencers: z
    .string()
    .max(2000, "LinkedIn influencers must be less than 2000 characters"),
  peopleToEmulate: z.string().max(2000, "People to emulate must be less than 2000 characters"),
  competitors: z.string().max(2000, "Competitors must be less than 2000 characters"),
})

export const researchFullSchema = researchBasicInformationSchema
  .merge(researchGoalsSchema)
  .merge(researchVoiceAndToneSchema)
  .merge(researchReferencesSchema)
