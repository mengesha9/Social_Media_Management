"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { eq } from "drizzle-orm"
import { db, businessMetricsTable } from "@squib/db"
import { businessSchema } from "@/schemas/accounts/business-schema"
import { Arr, ReferralSource } from "@/constants/user/onboarding-constants"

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
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { data: null, error: "User not authenticated" }
    }

    // First update the user metadata in Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      data: { 
        pending_access: pendingAccessValue,
        business_metrics_completed: true
      }
    })

    if (updateError) {
      return { data: null, error: "Failed to update user metadata" }
    }

    // Check if the business metrics record already exists
    const existingRecord = await db.query.businessMetricsTable.findFirst({
      where: eq(businessMetricsTable.userId, user.id)
    })

    type UpdateDataType = {
      annualRecurringRevenue: string;
      averageContractValue: string;
      lifetimeValue: string;
      referralSource?: string;
      updatedAt: Date;
    }

    type InsertDataType = {
      userId: string;
      annualRecurringRevenue: string;
      averageContractValue: string;
      lifetimeValue: string;
      referralSource?: string;
    }

    const updateData: UpdateDataType = {
      annualRecurringRevenue: data.arr,
      averageContractValue: data.acv,
      lifetimeValue: data.ltv,
      updatedAt: new Date(),
    }
    
    // Add referral source if provided
    if (data.referralSource) {
      updateData.referralSource = data.referralSource
    }

    if (existingRecord) {
      // Update existing record
      await db.update(businessMetricsTable)
        .set(updateData)
        .where(eq(businessMetricsTable.userId, user.id))
    } else {
      // Create new record
      const insertData: InsertDataType = {
        userId: user.id,
        annualRecurringRevenue: data.arr,
        averageContractValue: data.acv,
        lifetimeValue: data.ltv,
      }
      
      // Add referral source if provided
      if (data.referralSource) {
        insertData.referralSource = data.referralSource
      }
      
      await db.insert(businessMetricsTable)
        .values(insertData)
    }

    return { data: { success: true }, error: null }
  } catch (error) {
    console.error("Error saving business metrics:", error)
    return { data: null, error: "Failed to save business metrics" }
  }
} 