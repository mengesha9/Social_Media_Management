"use server"

import { z } from "zod"
import { landingFormSchema } from "@/schemas/landing/contact-form-schema"
import { db, landingContactTable } from "@squib/db"
import { sendFormSubmission } from "@/utils/landing/sendFormSubmission"

export type LandingContactDataInput = z.infer<typeof landingFormSchema>

export async function saveLandingContactData(data: LandingContactDataInput) {
  try {
    const result = landingFormSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }

    try {
      // Insert the data and get the inserted row back
      const insertedRows = await db
        .insert(landingContactTable)
        .values({
          firstName: result.data.firstName,
          lastName: result.data.lastName,
          email: result.data.workEmail,
          companyName: result.data.companyName,
          jobTitle: result.data.jobTitle,
          note: result.data.note,
        })
        .returning()
        
      const insertedContact = insertedRows[0]

      if (insertedContact) {
        // Send Slack notification - we don't have to wait for it to complete
        sendFormSubmission({
          id: insertedContact.id,
          firstName: insertedContact.firstName,
          lastName: insertedContact.lastName,
          email: insertedContact.email,
          companyName: insertedContact.companyName,
          jobTitle: insertedContact.jobTitle,
          note: insertedContact.note,
          createdAt: insertedContact.createdAt,
        }).catch((error) => {
          // Log Slack notification errors but don't fail the form submission
          console.error("Failed to send Slack notification:", error)
        })
      }
    } catch (error) {
      console.error("Error saving contact data:", error)
      return { data: null, error: "Failed to save contact data" }
    }

    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving contact data:", error)
    return { data: null, error: "Failed to save contact data" }
  }
}
