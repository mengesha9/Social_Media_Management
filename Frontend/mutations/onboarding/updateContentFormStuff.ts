"use server"

import { createClient } from "@/lib/supabase/server"
import { inspirationSchema } from "@/features/agent-onboarding/research/content-form"
import { z } from "zod"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { uploadMultipleFiles } from "@/lib/supabase/storage"

export async function updateContentFormStuff(
  data: z.infer<typeof inspirationSchema>
) {
  const [user, supabase] = await Promise.all([getUserInfo(), createClient()])
  const result = inspirationSchema.safeParse(data)
  if (!result.success) {
    return { error: result.error.message }
  }
  if (!user.data || user.error) {
    return { error: "User not found" }
  }
  const { inspirationWebsites, inspirationAccounts, inspirationFiles } =
    result.data

  // first we upload the files to supabase storage.
  const { success, urls, errors } = await uploadMultipleFiles(inspirationFiles)
}
