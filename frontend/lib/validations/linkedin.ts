import { z } from "zod"

export const linkedinAuthorExperienceSchema = z.object({
  company: z.string().min(1, "Company name is required"),
  isCurrent: z.boolean(),
  title: z.string().optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
})

export const linkedinAuthorEducationSchema = z.object({
  name: z.string().min(1, "Institution name is required"),
  title: z.string().optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  description: z.string().optional(),
})

export const createLinkedinAuthorSchema = z.object({
  name: z.string().min(1, "Author name is required").max(255, "Name is too long"),
  title: z.string().min(1, "Title is required").max(500, "Title is too long"),
  authorURL: z
    .string()
    .optional()
    .refine((val) => !val || z.string().url().safeParse(val).success, {
      message: "Please enter a valid URL",
    }),
  experience: z.array(linkedinAuthorExperienceSchema).default([]).optional(),
  education: z.array(linkedinAuthorEducationSchema).default([]).optional(),
})

export const createLinkedinPostSchema = z.object({
  content: z.string().min(1, "Post content is required").max(3000, "Content is too long"),
  authorId: z.string().uuid("Please select a valid author"),
  postedAt: z.date({
    message: "Posted date is required",
  }),
  postId: z.string().min(1, "Post ID is required"),
})

export type CreateLinkedinAuthorInput = z.infer<typeof createLinkedinAuthorSchema>
export type CreateLinkedinPostInput = z.infer<typeof createLinkedinPostSchema>
export type LinkedinAuthorExperience = z.infer<typeof linkedinAuthorExperienceSchema>
export type LinkedinAuthorEducation = z.infer<typeof linkedinAuthorEducationSchema>
