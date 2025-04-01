import { SettingsMutations } from "./mutations";

export const updateUser = async (
  userId: string,
  name: string,
  email: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    const response = await SettingsMutations.updateUser(userId, name, email)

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
    const response = await SettingsMutations.updatePassword(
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
      error: error instanceof Error ? error.message : "Failed to update password",
    }
  }
}
