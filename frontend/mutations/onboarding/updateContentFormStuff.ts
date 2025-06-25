"use server"

import { z } from "zod"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { inspirationSchema } from "@/schemas/onboarding/form-schemas"
import { businessesTable, BusinessFile, db, eq } from "@squib/db"

export async function updateContentFormStuff(
  data: z.infer<typeof inspirationSchema>
) {
  const result = inspirationSchema.safeParse(data)
  if (!result.success) {
    return { error: result.error.message }
  }
  const { data: user, error: userError } = await getUserInfo()
  if (!user || userError) {
    return { error: "User not found" }
  }
  try {
    if (user.business) {
      await db
        .update(businessesTable)
        .set({
          inspirationWebsites: result.data.inspirationWebsites,
          inspirationAccounts: result.data.inspirationAccounts,
          inspirationFiles: result.data.inspirationFiles as BusinessFile[],
        })
        .where(eq(businessesTable.id, user.business.id))
      return { error: null }
    } else {
      return { error: "Business not found" }
    }
  } catch (error) {
    console.error("Error updating content form stuff:", error)
    return { error: "Failed to update content form stuff" }
  }
}
