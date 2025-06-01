"use server"

import { createClient } from "@/lib/supabase/server"
import { businessesTable, db, eq, InferSelectModel } from "@squib/db"

export async function ensureBusiness(): Promise<{
  data: InferSelectModel<typeof businessesTable> | null
  error: string | null
}> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()

    if (error || !user) {
      console.error("Authentication error in ensureBusiness:", error)
      return { data: null, error: "User not found or not authenticated" }
    }

    console.log("ensureBusiness: Authenticated user ID:", user.id)

    // Check if user already has a business
    const [business] = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.userId, user.id))
      .limit(1)

    if (business) {
      console.log("ensureBusiness: Found existing business:", business.id)
      return { data: business, error: null }
    }

    console.log("ensureBusiness: Creating new business for user:", user.id)

    // Create a new business with default values for the current user
    // Use user.id directly from Supabase Auth to match RLS policy expectations
    const [newBusiness] = await db
      .insert(businessesTable)
      .values({
        userId: user.id, // This should match auth.uid() in RLS policies
        name: "",
        website: "",
        brandType: "",
        brandVoice: "",
        vertical: "",
        postLength: "",
        perspective: "",
        targetAudience: "",
        conversionFunnel: "",
        productDescription: "",
        audienceInformation: "",
        pitchDirections: "",
        productExplanation: "",
        agentFocus: "",
        competitor: "",
        contactList: "",
        inspirationWebsites: [],
        inspirationAccounts: [],
        inspirationFiles: [],
      })
      .returning()

    console.log("ensureBusiness: Successfully created business:", newBusiness.id)
    return { data: newBusiness, error: null }
  } catch (error) {
    console.error("Error ensuring business exists:", error)
    return {
      data: null,
      error:
        error instanceof Error
          ? error.message
          : "Failed to ensure business exists",
    }
  }
}
