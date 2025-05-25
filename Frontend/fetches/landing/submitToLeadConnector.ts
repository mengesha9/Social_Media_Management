"use server"

import { z } from "zod"
import { landingFormSchema } from "@/schemas/landing/contact-form-schema"

export type LeadConnectorSubmissionInput = z.infer<typeof landingFormSchema>

export async function submitToLeadConnector(
  data: LeadConnectorSubmissionInput
) {
  try {
    const result = landingFormSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid form data" }
    }

    // LeadConnector form submission endpoint
    const LEADCONNECTOR_FORM_URL =
      "https://api.leadconnectorhq.com/widget/form/477aek7QMyrAPnJpEmFO"

    // Format data for LeadConnector API
    const formData = new FormData()
    formData.append("firstName", result.data.firstName)
    formData.append("lastName", result.data.lastName)
    formData.append("email", result.data.workEmail)
    formData.append("companyName", result.data.companyName)
    formData.append("jobTitle", result.data.jobTitle)
    formData.append("note", result.data.note)

    try {
      const response = await fetch(LEADCONNECTOR_FORM_URL, {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      })

      if (!response.ok) {
        console.error(
          "LeadConnector API error:",
          response.status,
          response.statusText
        )
        return { data: null, error: "Failed to submit to LeadConnector" }
      }

      const responseData = await response.json()
      return { data: responseData, error: null }
    } catch (error) {
      console.error("Error submitting to LeadConnector:", error)
      return { data: null, error: "Failed to submit to LeadConnector" }
    }
  } catch (error) {
    console.error("Error in submitToLeadConnector:", error)
    return { data: null, error: "Failed to process form data" }
  }
}
