"use server"

import { z } from "zod"
import { emailCollectionSchema } from "@/schemas/landing/email-collection-schema"
import { db } from "@squib/db"
import { newsletterTable } from "@squib/db/src/schema/tracking/newsletter-schema"

export type EmailCollectionDataInput = z.infer<typeof emailCollectionSchema>

export async function saveEmailCollectionData(data: EmailCollectionDataInput) {
  try {
    const result = emailCollectionSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }

    try {
      await db.insert(newsletterTable).values({
        email: result.data.email,
        source: "footer",
        status: "subscribed",
      })
    } catch (error: any) {
      console.error("Error saving email form data:", error)

      // Check if it's a duplicate email error
      if (error?.message?.includes("duplicate") || error?.code === "23505") {
        return {
          data: null,
          error: "This email is already subscribed to our newsletter",
        }
      }
      return { data: null, error: "Failed to save email collection data" }
    }
    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving email form data:", error)
    return { data: null, error: "Failed to save email form data" }
  }
}
