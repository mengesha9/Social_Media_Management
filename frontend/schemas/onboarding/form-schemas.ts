import { z } from "zod"

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

const brandTypeEnum = z.enum(["personal", "business", ""])
const industryEnum = z.enum([
  "health",
  "finance",
  "technology",
  "education",
  "entertainment",
  "other",
  "",
])
const ageRangeTargetEnum = z.enum([
  "any",
  "18-24",
  "25-34",
  "35-44",
  "45-54",
  "55-64",
  "65+",
  "",
])
export const brandPurpose = z.object({
  name: z.string().min(1, "Name is required"),
  website: z
    .string()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid URL format",
    }),
  brandType: brandTypeEnum.refine(
    (val) => val !== "",
    "Brand type is required"
  ),
  industry: industryEnum.refine((val) => val !== "", "Industry is required"),
  ageRangeTarget: ageRangeTargetEnum.refine(
    (val) => val !== "",
    "Age range target is required"
  ),
})

const postLengthEnum = z.enum(["short", "medium", "long", "no-preference", ""])
const perspectiveEnum = z.enum([
  "first-person",
  "third-person",
  "no-preference",
  "",
])

export const contentDirection = z.object({
  postLength: postLengthEnum.refine(
    (val) => val !== "",
    "Post length is required"
  ),
  perspective: perspectiveEnum.refine(
    (val) => val !== "",
    "Perspective is required"
  ),
  vertical: z.string().optional(),
  targetAudience: z.string().optional(),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
})

export const audienceFunnel = z.object({
  targetAudience: z.string().optional(),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
  pitchDirections: z.string().optional(),
})

export const behaviorSliders = z.object({
  formality: z.number().min(0).max(100), // 0 = very casual, 100 = very formal
  creativity: z.number().min(0).max(100), // 0 = very literal, 100 = very creative
  educative: z.number().min(0).max(100), // 0 = not educative, 100 = very educative
  conversational: z.number().min(0).max(100), // 0 = standalone thoughts, 100 = very conversational
  friendly: z.number().min(0).max(100), // 0 = neutral, 100 = very friendly
  humorous: z.number().min(0).max(100), // 0 = serious, 100 = very humorous
})

export const productDetails = z.object({
  productExplanation: z.string().optional(),
  agentFocus: z.string().min(1, "Agent focus is required"),
})

export const competitorAnalysis = z.object({
  competitor: z.string().optional(),
  contactList: z.string().optional(),
})

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).optional(),
  inspirationAccounts: z.array(z.string()).optional(),
  inspirationFiles: z
    .union([
      z.array(z.string()),
      z.array(
        z.object({
          name: z.string(),
          path: z.string(),
          size: z.number(),
        })
      ),
      z.array(z.instanceof(File)),
    ])
    .optional(),
})

export const fullBusinessGoalsSchema = z.object({
  name: z.string().min(1, "Name is required"),
  website: z
    .string()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Invalid URL format",
    }),
  brandType: brandTypeEnum.refine(
    (val) => val !== "",
    "Brand type is required"
  ),
  industry: industryEnum.refine((val) => val !== "", "Industry is required"),
  ageRangeTarget: ageRangeTargetEnum.refine(
    (val) => val !== "",
    "Age range target is required"
  ),
  vertical: z.string().optional(),
  postLength: postLengthEnum.refine(
    (val) => val !== "",
    "Post length is required"
  ),
  perspective: perspectiveEnum.refine(
    (val) => val !== "",
    "Perspective is required"
  ),
  formality: z.number().min(0).max(100),
  creativity: z.number().min(0).max(100),
  educative: z.number().min(0).max(100),
  conversational: z.number().min(0).max(100),
  friendly: z.number().min(0).max(100),
  humorous: z.number().min(0).max(100),
  targetAudience: z.string().optional(),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
  pitchDirections: z.string().optional(),
  productExplanation: z.string().optional(),
  agentFocus: z.string().optional(),
  competitor: z.string().optional(),
  contactList: z.string().optional(),
  inspirationWebsites: z.array(z.string()).optional(),
  inspirationAccounts: z.array(z.string()).optional(),
})
