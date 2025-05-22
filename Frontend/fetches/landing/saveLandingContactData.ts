"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { landingFormSchema } from "@/schemas/landing/contact-form-schema"

export type LandingContactDataInput = z.infer<typeof landingFormSchema>

export async function saveLandingContactData(data: LandingContactDataInput) {
  try {
    const result = landingFormSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }

    // Get current user
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return { data: null, error: "User not authenticated" }
    }

    // Store all user data in Supabase Auth metadata
    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        first_name: data.firstName,
        last_name: data.lastName,
        company_name: data.companyName,
        job_title: data.jobTitle,
        work_email: data.workEmail,
        annual_recurring_revenue: data.arr,
        notes: data.note,
        created_at: new Date().toISOString(),
      },
    })

    if (updateError) {
      return { data: null, error: "Failed to update user data" }
    }

    // Save successful - redirect to pending access page
    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving contact data:", error)
    return { data: null, error: "Failed to save contact data" }
  }
}
