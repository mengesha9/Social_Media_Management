"use server"

import { z } from "zod"
import { emailCollectionSchema } from "@/schemas/landing/email-collection-schema"
import { db, userEmailFooterTable } from "@squib/db"

export type EmailCollectionDataInput = z.infer<typeof emailCollectionSchema>

export async function saveEmailCollectionData(data: EmailCollectionDataInput) {
  try {
    const result = emailCollectionSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }
    try {
      await db.insert(userEmailFooterTable).values({
        email: result.data.email,
      })
    } catch (error) {
      console.error("Error saving email form data:", error)
      return { data: null, error: "Failed to save email collection data" }
    }
    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving email form data:", error)
    return { data: null, error: "Failed to save email form data" }
  }
}
