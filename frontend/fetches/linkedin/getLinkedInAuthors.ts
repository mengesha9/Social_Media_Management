"use server"

import { db, linkedinAuthorDumpTable } from "@squib/db"
import { desc, ilike } from "drizzle-orm"
import checkIsAdmin from "../checkIsAdmin"

export async function getLinkedInAuthors(search?: string) {
  const isAdmin = await checkIsAdmin()
  if (!isAdmin) {
    return { data: null, error: "Unauthorized - Admin access required" }
  }

  try {
    let query = db.select().from(linkedinAuthorDumpTable)

    if (search) {
      query = query.where(ilike(linkedinAuthorDumpTable.name, `%${search}%`)) as any
    }

    const authors = await query.orderBy(desc(linkedinAuthorDumpTable.createdAt))

    return { data: authors, error: null }
  } catch (error) {
    console.error("Error fetching LinkedIn authors:", error)
    return { data: null, error: "Failed to fetch authors" }
  }
}
