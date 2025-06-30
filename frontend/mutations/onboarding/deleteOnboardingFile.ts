"use server"

import { createClient } from "@/lib/supabase/server"

export default async function deleteOnboardingFile(path: string) {
  const supabase = await createClient()
  const { error } = await supabase.storage
    .from("onboarding-research-files")
    .remove([path])
  return { error }
}
