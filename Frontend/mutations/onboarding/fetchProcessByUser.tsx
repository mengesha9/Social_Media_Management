"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, onboardingProcessTable } from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"

export const fetchProcessByUser = async (): Promise<{
  data: {
    process: InferSelectModel<typeof onboardingProcessTable> | null
  } | null
  error: string | null
}> => {
  const user = await getUserInfo()

  if (!user.data?.id) {
    return { data: null, error: "User not found" }
  }

  try {
    let process = null
    process = await db.query.onboardingProcessTable.findFirst({
      where: eq(onboardingProcessTable.userId, user.data.id),
    })

    if (!process) {
      await db.insert(onboardingProcessTable).values({
        userId: user.data.id,
        step: 1,
        isRegistered: true,
      })

      process = await db.query.onboardingProcessTable.findFirst({
        where: eq(onboardingProcessTable.userId, user.data.id),
      })
    }

    if (!process) {
      return { data: null, error: "Process not found" }
    }

    return { data: { process }, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error fetching process" }
  }
}
