"use server"

import { db, linkedinPostDumpTable, linkedinAuthorDumpTable, desc, eq } from "@squib/db"
import checkIsAdmin from "../checkIsAdmin"

export async function getLinkedInPosts(limit: number = 50) {
  const isAdmin = await checkIsAdmin()
  if (!isAdmin) {
    return { data: null, error: "Unauthorized - Admin access required" }
  }

  try {
    const posts = await db
      .select({
        id: linkedinPostDumpTable.id,
        content: linkedinPostDumpTable.content,
        postedAt: linkedinPostDumpTable.postedAt,
        postId: linkedinPostDumpTable.postId,
        createdAt: linkedinPostDumpTable.createdAt,
        authorId: linkedinPostDumpTable.authorId,
        authorName: linkedinAuthorDumpTable.name,
        authorTitle: linkedinAuthorDumpTable.title,
      })
      .from(linkedinPostDumpTable)
      .leftJoin(
        linkedinAuthorDumpTable,
        eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id)
      )
      .orderBy(desc(linkedinPostDumpTable.createdAt))
      .limit(limit)

    return { data: posts, error: null }
  } catch (error) {
    console.error("Error fetching LinkedIn posts:", error)
    return { data: null, error: "Failed to fetch posts" }
  }
}

