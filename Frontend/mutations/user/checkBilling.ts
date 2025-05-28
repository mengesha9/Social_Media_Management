"use server"

import { flowgladServer } from "@/flowglad"
import { createClient } from "@/lib/supabase/server"
import { updateUserPendingAccess } from "../admin/collections/updateUserPendingAccess"

export const checkBilling = async (): Promise<{
  success: boolean
  error?: string
}> => {
  const billing = await flowgladServer.getBilling()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.id) {
    return { success: false, error: "User not found" }
  }

  if (billing.currentSubscriptions && billing.currentSubscriptions.length > 0) {
    const result = await updateUserPendingAccess(user.id, 1)
    if (result.success) {
      return { success: true }
    }

    return { success: false, error: "Failed to update user pending access" }
  }

  return { success: false, error: "No active subscriptions" }
}
