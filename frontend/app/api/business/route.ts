import { createClient } from "@/lib/supabase/server"
import { businessesTable, db } from "@squib/db"
import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
// Schema for business update validation
const updateBusinessSchema = z.object({
  businessId: z.string().uuid(),
  inspirationWebsites: z.array(z.string().url()).optional(),
  inspirationAccounts: z.array(z.string()).optional(),
})

// Get authenticated user from Supabase
async function getAuthenticatedUser() {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  return { user, error }
}

// PATCH - Update business inspiration data
export async function PATCH(request: NextRequest) {
  try {
    const { user, error: authError } = await getAuthenticatedUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    
    // Validate request body
    const validationResult = updateBusinessSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        { error: "Invalid request data", details: validationResult.error.flatten() },
        { status: 400 }
      )
    }

    const { businessId, inspirationWebsites, inspirationAccounts } = validationResult.data

    // Verify business ownership
    const [business] = await db
      .select({
        id: businessesTable.id,
      })
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, businessId),
          eq(businessesTable.userId, user.id)
        )
      )
      .limit(1)

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    // Prepare update data
    const updateData: {
      inspirationWebsites?: string[]
      inspirationAccounts?: string[]
      updatedAt: Date
    } = {
      updatedAt: new Date(),
    }

    // Only update fields that are provided
    if (inspirationWebsites !== undefined) {
      updateData.inspirationWebsites = inspirationWebsites
    }
    
    if (inspirationAccounts !== undefined) {
      updateData.inspirationAccounts = inspirationAccounts
    }

    // Update business
    await db
      .update(businessesTable)
      .set(updateData)
      .where(eq(businessesTable.id, businessId))

    return NextResponse.json(
      { 
        message: "Business updated successfully",
        updatedFields: Object.keys(updateData).filter(key => key !== 'updatedAt')
      }, 
      { status: 200 }
    )
  } catch (error) {
    console.error("Error updating business:", error)
    return NextResponse.json(
      { error: "Failed to update business" },
      { status: 500 }
    )
  }
} 