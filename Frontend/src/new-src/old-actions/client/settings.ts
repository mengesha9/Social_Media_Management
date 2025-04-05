import { SettingsMutations as ServerSettingsMutations } from "@/new-src/old-actions/server/mutations";
import { SettingsMutations as ClientSettingsMutations } from "./mutations";

export const updateUser = async (
  userId: string,
  name: string,
  email: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    const response = await ClientSettingsMutations.updateUser(
      userId,
      name,
      email
    )

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to update user",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error updating user:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update user",
    }
  }
}

export const updatePassword = async (
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    const response = await ClientSettingsMutations.updatePassword(
      currentPassword,
      newPassword
    )

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to update password",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error updating password:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update password",
    }
  }
}

export const deleteUser = async (
  id: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    const response = await ServerSettingsMutations.deleteUser(id)

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to delete user",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error deleting user:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete user",
    }
  }
}
