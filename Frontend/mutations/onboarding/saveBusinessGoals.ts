"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fullBusinessGoalsSchema } from "@/schemas/onboarding/form-schemas"
import { businessesTable, db, eq } from "@squib/db"
import { z } from "zod"

export default async function saveBusinessGoals(
  data: z.infer<typeof fullBusinessGoalsSchema>
) {
  const result = fullBusinessGoalsSchema.safeParse(data)

  if (!result.success) {
    return { error: result.error.message }
  }
  const parsed = result.data

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  try {
    if (user.business) {
      await db
        .update(businessesTable)
        .set({
          ...parsed,
        })
        .where(eq(businessesTable.id, user.business.id))
    } else {
      await db.insert(businessesTable).values({
        ...parsed,
        userId: user.id,
      })
    }
    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Error saving business goals" }
  }
}
