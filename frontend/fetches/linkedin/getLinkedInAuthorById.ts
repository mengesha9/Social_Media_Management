"use server"

import { db, linkedinAuthorDumpTable } from "@squib/db"
import { eq } from "drizzle-orm"

export async function getLinkedInAuthorById(authorId: string) {
  try {
    const author = await db.query.linkedinAuthorDumpTable.findFirst({
      where: eq(linkedinAuthorDumpTable.id, authorId),
    })

    return { data: author, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch author" }
  }
}
