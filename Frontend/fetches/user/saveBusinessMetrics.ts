"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { eq } from "drizzle-orm"
import { db, businessMetricsTable } from "@squib/db"
import { businessSchema } from "@/schemas/accounts/business-schema"
import { Arr } from "@/constants/user/onboarding-constants"

export type BusinessMetricsInput = z.infer<typeof businessSchema>

export async function saveBusinessMetrics(data: BusinessMetricsInput) {
  try {
    const result = businessSchema.safeParse(data)
    if (!result.success) {
      return { data: null, error: "Invalid business metrics data" }
    }

    // Determine if ARR is high enough for the demo based on enum value
    // Value is high enough if it's B (250k-500k) or higher
    const isHighRevenue = data.arr !== Arr.A
    const pendingAccessValue = isHighRevenue ? 2 : 1

    // Get current user
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return { data: null, error: "User not authenticated" }
    }

    // First update the user metadata in Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        pending_access: pendingAccessValue,
        business_metrics_completed: true,
      },
    })

    if (updateError) {
      return { data: null, error: "Failed to update user metadata" }
    }


    try{

      await db.insert(businessMetricsTable).values({
        userId: user.id,
        annualRecurringRevenue: data.arr,
        averageContractValue: data.acv,
        lifetimeValue: data.ltv,
        referralSource: data.referralSource,
      }).onConflictDoUpdate({
        target: [businessMetricsTable.userId],
        set: {
          annualRecurringRevenue: data.arr,
          averageContractValue: data.acv,
          lifetimeValue: data.ltv,
          referralSource: data.referralSource,
          updatedAt: new Date(),
        },
      })
    } catch (error) {
      console.error("Error saving business metrics:", error)
      return { data: null, error: "Failed to save business metrics" }
    }

    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving business metrics:", error)
    return { data: null, error: "Failed to save business metrics" }
  }
}
