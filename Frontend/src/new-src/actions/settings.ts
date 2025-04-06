"use server"

import * as SettingsHelpers from "@/new-src/actions/helpers/settings"
import { UserData } from "@/new-src/utils/supabase/getUserData"

/**
 * Settings Module
 *
 * Provides server-side actions for user profile settings management.
 * Handles profile updates, password changes, and account deletion.
 */

/**
 * Response structure for profile update operations
 * @interface UpdateProfileResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {UserData} [data] - Updated user data when operation succeeds
 */
interface UpdateProfileResponse {
  success: boolean
  error?: string
  data?: UserData
}

/**
 * Response structure for password operations
 * @interface UpdatePasswordResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface UpdatePasswordResponse {
  success: boolean
  error?: string
}

/**
 * Response structure for account deletion operations
 * @interface DeleteAccountResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface DeleteAccountResponse {
  success: boolean
  error?: string
}

/**
 * Updates a user's profile information
 * Allows changing display name and email address
 *
 * @param {string} userId - User's unique identifier
 * @param {string} fullName - User's updated full name
 * @param {string} email - User's updated email address
 * @returns {Promise<UpdateProfileResponse>} Result with updated user data or error
 */
export async function updateProfile(
  userId: string,
  fullName: string,
  email: string
): Promise<UpdateProfileResponse> {
  try {
    // Validate required parameters
    if (!userId || !fullName || !email) {
      return {
        success: false,
        error: "User ID, full name, and email are all required",
      }
    }

    // Call helper function to perform the update
    const result = await SettingsHelpers.updateUserProfile(
      userId,
      fullName,
      email
    )

    return result
  } catch (error) {
    console.error("Error in updateProfile action:", error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update profile",
    }
  }
}

/**
 * Updates a user's password after verifying current password
 *
 * @param {string} userId - User's unique identifier
 * @param {string} currentPassword - User's current password for verification
 * @param {string} newPassword - New password to set
 * @returns {Promise<UpdatePasswordResponse>} Result of password update operation
 */
export async function updatePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<UpdatePasswordResponse> {
  try {
    // Validate required parameters
    if (!userId || !currentPassword || !newPassword) {
      return {
        success: false,
        error: "User ID, current password, and new password are all required",
      }
    }

    // Password complexity validation
    if (newPassword.length < 8) {
      return {
        success: false,
        error: "New password must be at least 8 characters long",
      }
    }

    // Call helper function to perform the password update
    const result = await SettingsHelpers.updateUserPassword(
      userId,
      currentPassword,
      newPassword
    )

    return result
  } catch (error) {
    console.error("Error in updatePassword action:", error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update password",
    }
  }
}

/**
 * Permanently deletes a user's account and all associated data
 *
 * @param {string} userId - User's unique identifier
 * @returns {Promise<DeleteAccountResponse>} Result of account deletion operation
 */
export async function deleteAccount(
  userId: string
): Promise<DeleteAccountResponse> {
  try {
    // Validate required parameters
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
      }
    }

    // Call helper function to perform the account deletion
    const result = await SettingsHelpers.deleteUserAccount(userId)

    if (!result.success) {
      return result
    }

    return result
  } catch (error) {
    console.error("Error in deleteAccount action:", error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to delete account",
    }
  }
}
