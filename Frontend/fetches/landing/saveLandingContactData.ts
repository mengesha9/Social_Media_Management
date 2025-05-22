"use server"

import { z } from "zod"
import { landingFormSchema } from "@/schemas/landing/contact-form-schema"
import { db, landingContactTable } from "@squib/db"

export type LandingContactDataInput = z.infer<typeof landingFormSchema>

export async function saveLandingContactData(data: LandingContactDataInput) {
  try {
    const result = landingFormSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }

    try {
      await db.insert(landingContactTable).values({
        firstName: result.data.firstName,
        lastName: result.data.lastName,
        email: result.data.workEmail,
        companyName: result.data.companyName,
        jobTitle: result.data.jobTitle,
        note: result.data.note,
      })
    } catch (error) {
      console.error("Error saving contact data:", error)
      return { data: null, error: "Failed to save contact data" }
    }

    // Save successful - redirect to pending access page
    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving contact data:", error)
    return { data: null, error: "Failed to save contact data" }
  }
}
