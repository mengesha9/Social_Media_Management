"use server"

import { createClient } from "@/lib/supabase/server"

export async function updateRegistration(isRegistered: boolean) {
  const supabase = await createClient()
  const { data, error: authError } = await supabase.auth.updateUser({
    data: {
      isRegistered: isRegistered,
    },
  })

  const { error: processError } = await supabase
    .from("onboardingProcessTable")
    .update({
      isRegistered: isRegistered,
    })
    .eq("userId", data?.user?.id)

  if (authError || processError) {
    return { error: authError || processError }
  }

  return { data }
}
