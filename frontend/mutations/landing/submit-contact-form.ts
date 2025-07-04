"use server"

import { db, inboundContactTable } from "@squib/db"
import {
  contactFormSchema,
  ContactFormData,
} from "@/schemas/landing/contact-form-schema"

export async function submitContactForm(data: ContactFormData) {
  try {
    // Validate the input data
    const validationResult = contactFormSchema.safeParse(data)
    if (!validationResult.success) {
      return {
        data: null,
        error: "Invalid form data. Please check your inputs and try again.",
      }
    }

    const { name, email, message } = validationResult.data

    // Insert the contact form submission into the database
    await db.insert(inboundContactTable).values({
      email,
      name,
      message,
    })

    return { data: true, error: null }
  } catch (error) {
    console.error("Error submitting contact form:", error)
    return {
      data: null,
      error: "Failed to submit your message. Please try again later.",
    }
  }
}
