import { z } from "zod"

export const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

const brandTypeEnum = z.enum(["personal", "business", ""])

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
})

const postLengthEnum = z.enum(["short", "medium", "long", "no-preference", ""])
const perspectiveEnum = z.enum([
  "first-person",
  "third-person",
  "no-preference",
  "",
])

export const contentDirection = z.object({
  vertical: z.string().min(1, "Vertical is required"),
  postLength: postLengthEnum.refine(
    (val) => val !== "",
    "Post length is required"
  ),
  perspective: perspectiveEnum.refine(
    (val) => val !== "",
    "Perspective is required"
  ),
  brandVoice: z.string().min(1, "Brand voice is required"),
})

export const audienceFunnel = z.object({
  targetAudience: z.string().min(1, "Target audience is required"),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
  pitchDirections: z.string().optional(),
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
  inspirationFiles: z.array(z.string()).optional(),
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
  vertical: z.string().min(1, "Vertical is required"),
  postLength: postLengthEnum.refine(
    (val) => val !== "",
    "Post length is required"
  ),
  perspective: perspectiveEnum.refine(
    (val) => val !== "",
    "Perspective is required"
  ),
  brandVoice: z.string().min(1, "Brand voice is required"),
  targetAudience: z.string().min(1, "Target audience is required"),
  conversionFunnel: z.string().optional(),
  productDescription: z.string().optional(),
  audienceInformation: z.string().optional(),
  pitchDirections: z.string().optional(),
  productExplanation: z.string().optional(),
  agentFocus: z.string().min(1, "Agent focus is required"),
})
