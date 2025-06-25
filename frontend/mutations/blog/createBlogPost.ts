"use server"

import { db, blogTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { z } from "zod"

const createBlogPostSchema = z.object({
  title: z.string().min(1, "Title is required"),
  slug: z.string().min(1, "Slug is required"),
  content: z.string().min(1, "Content is required"),
  excerpt: z.string().optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  keywords: z.string().optional(),
  featuredImage: z.string().optional(),
  featuredImageAlt: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  isPublished: z.boolean().default(false),
})

export type CreateBlogPostInput = z.infer<typeof createBlogPostSchema>

export async function createBlogPost(input: CreateBlogPostInput) {
  try {
    // Validate input
    const parsed = createBlogPostSchema.safeParse(input)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }

    // Check authentication
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Create the blog post
    const [newPost] = await db
      .insert(blogTable)
      .values({
        ...parsed.data,
        authorId: user.id,
        publishedAt: parsed.data.isPublished ? new Date() : null,
      })
      .returning()

    return { data: newPost, error: null }
  } catch (error) {
    console.error("Error creating blog post:", error)
    return { data: null, error: "Failed to create blog post" }
  }
}
