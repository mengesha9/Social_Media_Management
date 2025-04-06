import { createClient } from "@/lib/utils/supabase/client";

export const updateUser = async (
  userId: string,
  name: string,
  email: string
): Promise<{ success: boolean; error?: string }> => {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  const session = data.session

  if (!session) {
    return {
      success: false,
      error: "No active session",
    }
  }

  if (!userId || !name || !email) {
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // 1. Update the user metadata in Auth
    const { error: authError } = await supabase.auth.updateUser({
      email,
      data: { 
        full_name: name,
        email: email
      }
    })

    if (authError) {
      return {
        success: false,
        error: `Auth update failed: ${authError.message}`,
      }
    }

    // 2. Update the public user record
    const response = await supabase
      .schema("public")
      .from("users")
      .update({
        full_name: name,
        email,
      })
      .eq("id", userId)

    if (response.error) {
      return {
        success: false,
        error: `Public record update failed: ${response.error.message}`,
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    }
  }
}

export const updatePassword = async (
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> => {
  const supabase = createClient()
  
  try {
    // First verify the current password by attempting to sign in
    const { data: userData, error: signInError } = await supabase.auth.signInWithPassword({
      email: (await supabase.auth.getUser()).data.user?.email || '',
      password: currentPassword
    });

    // If sign-in fails, the current password is incorrect
    if (signInError || !userData.user) {
      return {
        success: false,
        error: "Current password is incorrect",
      }
    }

    // If verification succeeded, update the password
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    })

    if (error) {
      return {
        success: false,
        error: `Password update failed: ${error.message}`,
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    }
  }
}
