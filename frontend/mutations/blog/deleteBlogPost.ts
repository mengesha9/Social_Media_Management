"use server"

import { db, blogTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"

export async function deleteBlogPost(id: string) {
  try {
    // Check authentication
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    // Check if post exists
    const existingPost = await db.query.blogTable.findFirst({
      where: eq(blogTable.id, id),
    })

    if (!existingPost) {
      return { data: null, error: "Blog post not found" }
    }

    // Delete the blog post
    await db.delete(blogTable).where(eq(blogTable.id, id))

    return { data: true, error: null }
  } catch (error) {
    console.error("Error deleting blog post:", error)
    return { data: null, error: "Failed to delete blog post" }
  }
}
