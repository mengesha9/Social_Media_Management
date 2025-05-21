"use server"

import { db } from "@squib/db"

export const fetchAllCharacters = async () => {
  try {
    const characters = await db.query.charactersTable.findMany()
    return { data: characters, error: null }
  } catch (error) {
    console.error("Error fetching characters:", error)
    return { data: null, error: "Failed to fetch characters" }
  }
}
