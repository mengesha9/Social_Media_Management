"use server"

import { createClient } from "@/lib/supabase/server"

export async function updateArr(arr: number) {
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({
    data: {
      pending_access: arr,
    },
  })

  return { error }
}
