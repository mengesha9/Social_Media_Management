"use server"

import { db, usersTable } from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"

export const fetchUserSheet = async (
  userId: string
): Promise<{
  data: InferSelectModel<typeof usersTable> | null
  error: string | null
}> => {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      return { data: null, error: "User not found" }
    }

    return { data: user, error: null }
  } catch (error) {
    console.error("Error fetching user sheet:", error)
    return { data: null, error: "Failed to fetch user sheet" }
  }
}
