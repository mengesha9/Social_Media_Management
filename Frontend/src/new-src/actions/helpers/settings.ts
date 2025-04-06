"use server"

import { db } from "@/db"
import { sendVerificationEmail } from "@/new-src/actions/auth"
import { users as authUsers, usersTable } from "@/new-src/db/schema/user/user-schema"
import { getServerEnvVar } from "@/new-src/utils/env"
import { getUserData, UserData } from "@/new-src/utils/supabase/getUserData"
import { createClient } from "@/new-src/utils/supabase/server"
import { eq } from "drizzle-orm"

/**
 * Response structure for profile update operations
 * @interface ProfileUpdateResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {UserData} [data] - Updated user data when operation succeeds
 */
interface ProfileUpdateResponse {
  success: boolean
  error?: string
  data?: UserData
}

/**
 * Response structure for password operations
 * @interface PasswordOperationResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface PasswordOperationResponse {
  success: boolean
  error?: string
}

/**
 * Response structure for account deletion operations
 * @interface AccountDeletionResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface AccountDeletionResponse {
  success: boolean
  error?: string
}

/**
 * Updates a user's profile information in the database
 * Used to modify name and email address
 *
 * @param {string} userId - User's unique identifier
 * @param {string} fullName - User's updated full name
 * @param {string} email - User's updated email address
 * @returns {Promise<ProfileUpdateResponse>} Updated user data or error information
 */
export const updateUserProfile = async (
  userId: string,
  fullName: string,
  email: string
): Promise<ProfileUpdateResponse> => {
  // Validate required parameters
  if (!userId) {
    console.error("Missing required user ID for profile update")
    return {
      success: false,
      error: "User ID is required",
    }
  }

  try {
    // Get current user data
    const currentUserData = await getUserData({
      withOngoingAgentRuntimeSessions: false,
      withSubscriptions: true,
      withAgentRuntimeSessions: false,
      withAgents: false,
    })

    if (!currentUserData.success || !currentUserData.data) {
      throw new Error("Failed to retrieve current user data")
    }

    // Check if name or email has changed
    const isNameChanged = fullName !== currentUserData.data?.fullName
    const isEmailChanged = email !== currentUserData.data?.email

    // Create update data object
    const updateData: Partial<typeof usersTable.$inferInsert> = {}

    // Update name if it has changed
    if (isNameChanged) {
      updateData.fullName = fullName
    }

    // Update email if it has changed
    if (isEmailChanged) {
      updateData.email = email
      updateData.emailVerified = false

      // Update email in Supabase Auth
      const supabase = await createClient()
      const { error: authUpdateError } = await supabase.auth.updateUser({
        email: email,
      })

      if (authUpdateError) {
        throw new Error(
          `Failed to update auth email: ${authUpdateError.message}`
        )
      }

      const APP_URL = await getServerEnvVar("NEXT_PUBLIC_APP_URL");

      // Send verification email for the new email address
      const emailVerificationResponse = await sendVerificationEmail(
        userId,
        email,
        fullName || "User",
        `${APP_URL}/dashboard/verification/email-verification`
      )

      if (!emailVerificationResponse.success) {
        throw new Error(
          `Failed to send verification email: ${emailVerificationResponse.error}`
        )
      }
    }

    // Update user record in database
    await db.update(usersTable).set(updateData).where(eq(usersTable.id, userId))

    // Fetch updated user data to return
    const userResponse = await getUserData({
      withSubscriptions: true,
      withAgentRuntimeSessions: false,
    })

    // Validate user data retrieval
    if (!userResponse.success || !userResponse.data) {
      throw new Error(
        userResponse.error || "Failed to retrieve updated user data"
      )
    }

    return {
      success: true,
      data: userResponse.data,
    }
  } catch (error) {
    console.error("Error updating user profile:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update user profile",
    }
  }
}

/**
 * Validates current password and updates to new password
 *
 * @param {string} userId - User's unique identifier
 * @param {string} currentPassword - User's current password for verification
 * @param {string} newPassword - New password to set
 * @returns {Promise<PasswordOperationResponse>} Result of password update operation
 */
export const updateUserPassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<PasswordOperationResponse> => {
  // Validate required parameters
  if (!userId || !currentPassword || !newPassword) {
    console.error("Missing required parameters for password update")
    return {
      success: false,
      error: "User ID, current password, and new password are all required",
    }
  }

  try {
    // Get Supabase client for authentication operations
    const supabase = await createClient()

    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      throw new Error("User not found")
    }

    // First verify the current password is correct
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: userData.user.email || "",
      password: currentPassword,
    })

    // If verification fails, return error
    if (verifyError) {
      return {
        success: false,
        error: "Current password is incorrect",
      }
    }

    // Update password through Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    })

    // Check for errors during update
    if (updateError) {
      throw new Error(updateError.message)
    }

    return { success: true }
  } catch (error) {
    console.error("Error updating user password:", error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update password",
    }
  }
}

/**
 * Permanently deletes a user account from the database and associated data
 *
 * @param {string} userId - User's unique identifier
 * @returns {Promise<AccountDeletionResponse>} Result of account deletion operation
 */
export const deleteUserAccount = async (
  userId: string
): Promise<AccountDeletionResponse> => {
  // Validate required parameters
  if (!userId) {
    console.error("Missing required user ID for account deletion")
    return {
      success: false,
      error: "User ID is required",
    }
  }

  try {
    // Delete user record from database
    await db.delete(usersTable).where(eq(usersTable.id, userId))

    // Delete the user's data from the auth.users table
    await db.delete(authUsers).where(eq(authUsers.id, userId))

    // Return success (auth record remains but DB record is gone)
    return { success: true }
  } catch (error) {
    console.error("Error deleting user account:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to delete user account",
    }
  }
}
