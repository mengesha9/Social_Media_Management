"use server"

import { createClient } from "@/lib/supabase/server"
import { businessesTable, db, eq, InferSelectModel, processTable } from "@squib/db"

/**
 * Parameters for the ensureBusiness function
 */
interface EnsureBusinessParams {
  business?: InferSelectModel<typeof businessesTable>
  process?: InferSelectModel<typeof processTable>
}

/**
 * Return type for the ensureBusiness function
 */
interface EnsureBusinessResult {
  data: {
    business: InferSelectModel<typeof businessesTable>
    process: InferSelectModel<typeof processTable>
  } | null
  error: string | null
}

/**
 * Ensures that the authenticated user has both a business and an associated process.
 * If businessId or processId are provided, it will check those first.
 * Creates new records if they don't exist or don't belong to the user.
 */
export async function ensureBusiness(
  params: EnsureBusinessParams = {}
): Promise<EnsureBusinessResult> {
  const { business, process } = params

  try {
    // Get authenticated user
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

    let currentBusiness: InferSelectModel<typeof businessesTable> | null = null

    // Step 1: Check businessId first if provided
    if (business) {
      console.log("ensureBusiness: Checking provided businessId:", business.id)
      
      const [existingBusiness] = await db
        .select()
        .from(businessesTable)
        .where(eq(businessesTable.id, business.id))
        .limit(1)

      // Verify the business belongs to the current user
      if (existingBusiness && existingBusiness.userId === user.id) {
        console.log("ensureBusiness: Found valid business for provided ID")
        currentBusiness = existingBusiness
      } else if (existingBusiness) {
        console.warn("ensureBusiness: Business exists but doesn't belong to user")
      } else {
        console.warn("ensureBusiness: Provided businessId not found")
      }
    }

    // Step 2: If no valid business found, look for user's existing business
    if (!currentBusiness) {
      console.log("ensureBusiness: Looking for user's existing business")
      
      const [userBusiness] = await db
        .select()
        .from(businessesTable)
        .where(eq(businessesTable.userId, user.id))
        .limit(1)

      if (userBusiness) {
        console.log("ensureBusiness: Found existing business:", userBusiness.id)
        currentBusiness = userBusiness
      }
    }

    // Step 3: Create new business if none exists
    if (!currentBusiness) {
      console.log("ensureBusiness: Creating new business for user:", user.id)

      const [newBusiness] = await db
        .insert(businessesTable)
        .values({
          userId: user.id, // This should match auth.uid() in RLS policies
          name: "",
          website: "",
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

      console.log("ensureBusiness: Successfully created business:", newBusiness.id)
      currentBusiness = newBusiness
    }

    let currentProcess: InferSelectModel<typeof processTable> | null = null

    // Step 4: Check processId first if provided
    if (process) {
      console.log("ensureBusiness: Checking provided processId:", process.id)
      
      const [existingProcess] = await db
        .select()
        .from(processTable)
        .where(eq(processTable.id, process.id))
        .limit(1)

      // Verify the process belongs to the current user and business
      if (
        existingProcess && 
        existingProcess.userId === user.id && 
        existingProcess.businessId === currentBusiness.id
      ) {
        console.log("ensureBusiness: Found valid process for provided ID")
        currentProcess = existingProcess
      } else if (existingProcess) {
        console.warn("ensureBusiness: Process exists but doesn't match user/business")
      } else {
        console.warn("ensureBusiness: Provided processId not found")
      }
    }

    // Step 5: If no valid process found, look for business's existing process
    if (!currentProcess) {
      console.log("ensureBusiness: Looking for business's existing process")
      
      const [businessProcess] = await db
        .select()
        .from(processTable)
        .where(eq(processTable.businessId, currentBusiness.id))
        .limit(1)

      if (businessProcess) {
        console.log("ensureBusiness: Found existing process:", businessProcess.id)
        currentProcess = businessProcess
      }
    }

    // Step 6: Create new process if none exists
    if (!currentProcess) {
      console.log("ensureBusiness: Creating new process for business:", currentBusiness.id)

      const [newProcess] = await db
        .insert(processTable)
        .values({
          userId: user.id,
          businessId: currentBusiness.id,
          step: 1,
          displayBusinessInterest: false,
          displayGeneration: false,
          credentials: {
            twitterUsername: '',
            twitterEmail: '',
            twitterPassword: '',
          },
        })
        .returning()

      console.log("ensureBusiness: Successfully created process:", newProcess.id)
      currentProcess = newProcess
    }

    // Ensure we have both business and process
    if (!currentBusiness || !currentProcess) {
      throw new Error("Failed to ensure business and process exist")
    }

    return { 
      data: { 
        business: currentBusiness, 
        process: currentProcess 
      }, 
      error: null 
    }

  } catch (error) {
    console.error("Error ensuring business and process exist:", error)
    return {
      data: null,
      error:
        error instanceof Error
          ? error.message
          : "Failed to ensure business and process exist",
    }
  }
}
