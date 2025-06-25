"use server"

import { db, blogTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"
import { z } from "zod"

const updateBlogPostSchema = z.object({
  id: z.string(),
  title: z.string().min(1, "Title is required").optional(),
  slug: z.string().min(1, "Slug is required").optional(),
  content: z.string().min(1, "Content is required").optional(),
  excerpt: z.string().optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  keywords: z.string().optional(),
  featuredImage: z.string().optional(),
  featuredImageAlt: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  isPublished: z.boolean().optional(),
})

export type UpdateBlogPostInput = z.infer<typeof updateBlogPostSchema>

export async function updateBlogPost(input: UpdateBlogPostInput) {
  try {
    // Validate input
    const parsed = updateBlogPostSchema.safeParse(input)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }

    // Check authentication
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Get current post to check ownership
    const existingPost = await db.query.blogTable.findFirst({
      where: eq(blogTable.id, parsed.data.id),
    })

    if (!existingPost) {
      return { data: null, error: "Blog post not found" }
    }

    // Extract id from the update data
    const { id, ...updateData } = parsed.data

    // Prepare update data with proper publish logic
    const finalUpdateData = {
      ...updateData,
      updatedAt: new Date(),
      // Set publishedAt based on isPublished status
      ...(updateData.isPublished !== undefined && {
        publishedAt: updateData.isPublished ? new Date() : null,
      }),
    }

    // Update the blog post
    const [updatedPost] = await db
      .update(blogTable)
      .set(finalUpdateData)
      .where(eq(blogTable.id, id))
      .returning()

    return { data: updatedPost, error: null }
  } catch (error) {
    console.error("Error updating blog post:", error)
    return { data: null, error: "Failed to update blog post" }
  }
}
