"use server"

import { db, linkedinAuthorDumpTable } from "@squib/db"
import { eq } from "drizzle-orm"

export async function getLinkedInAuthorByUrl(authorUrl: string) {
  try {
    const author = await db.query.linkedinAuthorDumpTable.findFirst({
      where: eq(linkedinAuthorDumpTable.authorURL, authorUrl),
    })

    return { data: author, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch author" }
  }
}
