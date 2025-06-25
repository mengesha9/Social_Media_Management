"use server"

import { createClient } from "@/lib/supabase/server"

export async function updateRegistration(
  isRegistered: boolean
): Promise<{ error: string | null }> {
  try {
    const supabase = await createClient()
    const { data, error: authError } = await supabase.auth.updateUser({
      data: {
        isRegistered: isRegistered,
      },
    })

    if (!data?.user?.id || authError) {
      return { error: "User ID not found" }
    }

    return { error: null }
  } catch (error) {
    console.error("Error updating registration", error)
    return { error: "Error updating registration" }
  }
}
