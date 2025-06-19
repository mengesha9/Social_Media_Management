"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { businessesTable, db, processTable } from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"

export const fetchOnboardingProcess = async (): Promise<{
  data: {
    process: InferSelectModel<typeof processTable> | null
    businessGoals: InferSelectModel<typeof businessesTable> | null
  } | null
  error: string | null
}> => {
  const user = await getUserInfo()

  if (!user.data?.id) {
    return { data: null, error: "User not found" }
  }

  try {
    let process = null
    process = await db.query.processTable.findFirst({
      where: eq(processTable.userId, user.data.id),
    })

    if (!process) {
      const [newProcess] = await db
        .insert(processTable)
        .values({
          userId: user.data.id,
          step: 1,
          displayBusinessInterest: true,
        })
        .returning()

      process = newProcess
    }

    let businessGoals = null
    businessGoals = await db.query.businessesTable.findFirst({
      where: eq(businessesTable.userId, user.data.id),
    })

    if (!businessGoals) {
      const [newBusinessGoals] = await db
        .insert(businessesTable)
        .values({
          userId: user.data.id,
          name: "",
          brandType: "",
          vertical: "",
          postLength: "",
          perspective: "",
          targetAudience: "",
          conversionFunnel: "",
          productDescription: "",
          audienceInformation: "",
          pitchDirections: "",
          competitor: "",
          contactList: "",
          inspirationWebsites: [],
          inspirationAccounts: [],
          inspirationFiles: [],
          industry: "",
          ageRangeTarget: "",
          formality: 50,
          creativity: 50,
          educative: 50,
          conversational: 50,
          friendly: 50,
          humorous: 50,
        })
        .returning()
      businessGoals = newBusinessGoals

      await db
        .update(processTable)
        .set({
          businessId: newBusinessGoals.id,
        })
        .where(eq(processTable.userId, user.data.id))
    }

    return {
      data: { process, businessGoals: businessGoals || null },
      error: null,
    }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error fetching process" }
  }
}
