"use server"

import { eq } from "drizzle-orm"

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"

/**
 * Generate a new verification URL
 * @param userId - The user's ID
 * @param verificationUrl - The verification URL
 * @param secretToken - Optional secret token for additional security
 * @returns The new verification URL
 */
export const generateVerificationUrl = async (
  userId: string,
  verificationUrl: string,
  secretToken?: string
): Promise<{
  success: boolean
  error?: string
  data?: { verificationUrl: string }
}> => {
  // Check if required parameters are provided
  if (!userId || !verificationUrl) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Generate a new token with the secret if provided
    const tokenData = secretToken 
      ? `${userId}:${Date.now()}:${secretToken}`
      : `${userId}:${Date.now()}`
    
    const newToken = btoa(tokenData)

    // Store the secret token in the database if provided
    if (secretToken) {
      await db.update(usersTable)
        .set({
          verificationSecret: secretToken,
        })
        .where(eq(usersTable.id, userId))
    }

    // Return the new verification URL
    return {
      success: true,
      data: {
        verificationUrl: `${verificationUrl}?token=${newToken}`,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error generating verification URL: ", error)

    // Return the error
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to generate verification URL",
    }
  }
}

/**
 * Send an email
 * @param email - The email to send the email to
 * @param name - The name of the recipient
 * @param subject - The subject of the email
 * @param content - The content of the email
 * @returns True if the email was sent successfully, false otherwise
 */
export const sendEmail = async (
  email: string,
  name: string,
  subject: string,
  content: string
): Promise<{ success: boolean; error?: string }> => {
  // Check if required parameters are provided
  if (!email || !name || !subject || !content) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  // Check if the SendGrid API key is provided
  if (!process.env.SENDGRID_API_KEY) {
    // Log the error
    console.error("Missing required environment variable")

    // Return false if the environment variable is missing
    return {
      success: false,
      error: "Missing required environment variable",
    }
  }

  try {
    // Send the email
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email, name }],
            subject: subject,
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Squib AI Agents",
        },
        content: [
          {
            type: "text/html",
            value: content,
          },
        ],
      }),
    })

    // Check if the email was sent successfully
    if (!response.ok) {
      throw new Error("Failed to send email")
    }

    // Return true if the email was sent successfully
    return {
      success: true,
    }
  } catch (error) {
    // Log the error
    console.error("Error sending email: ", error)

    // Return the error
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send email",
    }
  }
}

/**
 * Update the user's email verification status
 * @param userId - The user's ID
 * @returns True if the user's email verification status was updated successfully, false otherwise
 */
export const updateUserValidation = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
}> => {
  // Check if required parameters are provided
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Update the user's email verification status
    const updatedUser = await db
      .update(usersTable)
      .set({
        emailVerified: true,
      })
      .where(eq(usersTable.id, userId))

    // Check if the user was updated successfully
    if (!updatedUser) {
      throw new Error("Failed to update user validation")
    }

    // Return true if the user's email verification status was updated successfully
    return {
      success: true,
    }
  } catch (error) {
    // Log the error
    console.error("Error updating user validation: ", error)

    // Return the error
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update user validation",
    }
  }
}

/**
 * Check if the user's email verification status is true
 * @param userId - The user's ID
 * @returns True if the user's email verification status is true, false otherwise
 */
export const checkEmailValidation = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  data?: { emailVerified: boolean }
}> => {
  // Check if required parameters are provided
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Check if the user's email verification status is true
    const userData = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))

    // Check if the user was found
    if (userData.length === 0) {
      throw new Error("User not found")
    }

    // Get the user
    const user = userData[0]

    // Check if the user was found
    if (!user) {
      throw new Error("User not found")
    }

    // Return true if the user's email verification status is true
    return {
      success: true,
      data: {
        emailVerified: user.emailVerified,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error checking email validation: ", error)

    // Return false if the email fails to validate
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to check email validation",
    }
  }
}
