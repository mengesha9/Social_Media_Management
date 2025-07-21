"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"

export async function sendSupportMessage(message: string, supportType: string) {
  const supabase = await createClient()
  const { data, error } = await getUserInfo()
  if (error) {
    return { error: "Failed to get user info" }
  }

  const { error: supportError, data: supportData } = await supabase
    .from("support")
    .insert({ message, user_id: data?.id, support_type: supportType })

  return { error: supportError, data: supportData }
}
