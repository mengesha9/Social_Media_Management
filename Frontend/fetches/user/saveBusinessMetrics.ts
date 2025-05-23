"use server"

import { Arr } from "@/constants/user/onboarding-constants"
import { createClient } from "@/lib/supabase/server"
import { businessSchema } from "@/schemas/accounts/business-schema"
import { businessMetricsTable, db } from "@squib/db"
import { eq } from "drizzle-orm"
import { z } from "zod"

export type BusinessMetricsInput = z.infer<typeof businessSchema>

export async function saveBusinessMetrics(
  businessMetrics: BusinessMetricsInput
): Promise<{
  data: { success: boolean } | null
  error: string | null
}> {
  try {
    if (!businessMetrics) {
      return { data: null, error: "No data provided" }
    }

    const result = businessSchema.safeParse(businessMetrics)
    if (!result.success) {
      return { data: null, error: "Invalid business metrics data" }
    }

    // Determine if ARR is high enough for the demo based on enum value
    // Value is high enough if it's B (250k-500k) or higher
    const isHighRevenue = result.data.arr !== Arr.A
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

    // Check if the business metrics record already exists
    const existingRecords = await db
      .select()
      .from(businessMetricsTable)
      .where(eq(businessMetricsTable.userId, user.id))

    if (existingRecords.length > 0) {
      // Update existing record
      await db
        .update(businessMetricsTable)
        .set({
          annualRecurringRevenue: result.data.arr,
          averageContractValue: result.data.acv,
          lifetimeValue: result.data.ltv,
          updatedAt: new Date(),
          referralSource: result.data.referralSource,
        })
        .where(eq(businessMetricsTable.userId, user.id))
    } else {
      await db.insert(businessMetricsTable).values({
        userId: user.id,
        annualRecurringRevenue: result.data.arr,
        averageContractValue: result.data.acv,
        lifetimeValue: result.data.ltv,
        referralSource: result.data.referralSource,
      })
    }

    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving business metrics:", error)
    return { data: null, error: "Failed to save business metrics" }
  }
}
