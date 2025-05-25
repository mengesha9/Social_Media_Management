"use server"

import { sendWelcomeEmail } from "@/mutations/admin/collections/email-service"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { db, usersTable } from "@squib/db"
import {
  businessGoalsTable,
  onboardingProcessTable,
} from "@squib/db/src/schema"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { eq, InferInsertModel } from "drizzle-orm"
import { generateSecurePassword } from "./password-generator"
import { createStripeCustomer, deleteStripeCustomer } from "./stripe-service"

interface CreateProcessData {
  fullName?: string
  email: string
  businessGoals?: Partial<InferInsertModel<typeof businessGoalsTable>>
  displayBusinessInterest?: boolean
}

interface CreateProcessResponse {
  success: boolean
  error?: string
  data?: {
    userId: string
    processId: string
    businessGoalsId?: string
  }
}

/**
 * Creates default business goals with placeholder values
 */
function createDefaultBusinessGoals(): InferInsertModel<
  typeof businessGoalsTable
> {
  return {
    brandType: "",
    businessName: "",
    businessWebsite: "",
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
  }
}

/**
 * Validates environment variables
 */
function validateEnvironment() {
  const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")
  const stripeSecretKey = getPrivateEnv("STRIPE_SK")
  const SUPABASE_URL = getPrivateEnv("NEXT_PUBLIC_SUPABASE_URL")
  const SUPABASE_SERVICE_ROLE = getPrivateEnv("SUPABASE_SERVICE_ROLE_KEY")

  if (!SENDGRID_KEY) {
    throw new Error("SENDGRID_API_KEY is not set")
  }
  if (!stripeSecretKey) {
    throw new Error("STRIPE_SECRET_KEY is not set")
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
    throw new Error("Supabase credentials are not set")
  }

  return { SENDGRID_KEY, stripeSecretKey, SUPABASE_URL, SUPABASE_SERVICE_ROLE }
}

/**
 * Creates a user account in Supabase
 */
async function createSupabaseUser(
  email: string,
  fullName: string,
  tempPassword: string,
  stripeCustomerId: string,
  supabaseUrl: string,
  supabaseServiceRole: string
) {
  const adminClient = createSupabaseClient(supabaseUrl, supabaseServiceRole, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  const res = await adminClient.auth.signUp({
    email,
    password: tempPassword,
    options: {
      data: {
        full_name: fullName,
        email,
        isPending: true,
        stripe_customer_id: stripeCustomerId,
        timezone,
        onboard_complete: false,
        pending_access: 3,
        isRegistered: false,
      },
    },
  })

  if (res.error) {
    throw new Error(`Supabase create user error: ${res.error.message}`)
  }

  if (!res.data.user) {
    throw new Error("User not created")
  }

  return res.data.user
}

/**
 * Creates process and business goals for existing user
 */
async function createProcessForExistingUser(
  userId: string,
  customBusinessGoals?: Partial<InferInsertModel<typeof businessGoalsTable>>,
  displayBusinessInterest: boolean = false
): Promise<CreateProcessResponse> {
  try {
    const result = await db.transaction(async (tx) => {
      // Create business goals (use custom or default)
      const businessGoalsData = customBusinessGoals
        ? {
            ...createDefaultBusinessGoals(),
            ...customBusinessGoals,
          }
        : createDefaultBusinessGoals()

      const [insertedBusinessGoals] = await tx
        .insert(businessGoalsTable)
        .values(businessGoalsData)
        .returning()

      // Create onboarding process with business goals ID
      const [insertedProcess] = await tx
        .insert(onboardingProcessTable)
        .values({
          userId: userId,
          businessGoalsId: insertedBusinessGoals.id,
          isRegistered: true,
          step: 1,
          displayBusinessInterest,
          isWeekOneComplete: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning()

      return {
        userId: userId,
        processId: insertedProcess.id,
        businessGoalsId: insertedBusinessGoals.id,
      }
    })

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    console.error("Process creation for existing user failed:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Process creation failed",
    }
  }
}

/**
 * Creates user account, process and business goals for new user
 */
async function createProcessForNewUser(
  userInfo: { email: string; fullName: string },
  customBusinessGoals:
    | Partial<InferInsertModel<typeof businessGoalsTable>>
    | undefined,
  envVars: {
    SENDGRID_KEY: string
    stripeSecretKey: string
    SUPABASE_URL: string
    SUPABASE_SERVICE_ROLE: string
  },
  displayBusinessInterest: boolean = false
): Promise<CreateProcessResponse> {
  const { email, fullName } = userInfo
  const { SENDGRID_KEY, stripeSecretKey, SUPABASE_URL, SUPABASE_SERVICE_ROLE } =
    envVars

  // Generate secure password
  const tempPassword = generateSecurePassword()

  // Create Stripe customer
  const { customer, error: stripeError } = await createStripeCustomer(
    { email, fullName },
    stripeSecretKey
  )

  if (stripeError || !customer) {
    return {
      success: false,
      error: stripeError || "Failed to create Stripe customer",
    }
  }

  const stripeCustomerId = customer.id
  let emailError: string | undefined

  try {
    // Main transaction for database operations
    const result = await db.transaction(async (tx) => {
      // Create Supabase user
      await createSupabaseUser(
        email,
        fullName,
        tempPassword,
        stripeCustomerId,
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE
      )

      // Get the created user
      const newUser = await tx.query.usersTable.findFirst({
        where: eq(usersTable.email, email),
      })

      if (!newUser?.id) {
        throw new Error("Failed to get user ID - user not found")
      }

      // Create business goals (use custom or default)
      const businessGoalsData = customBusinessGoals
        ? {
            ...createDefaultBusinessGoals(),
            ...customBusinessGoals,
          }
        : createDefaultBusinessGoals()

      const [insertedBusinessGoals] = await tx
        .insert(businessGoalsTable)
        .values(businessGoalsData)
        .returning()

      // Create onboarding process with business goals ID
      const [insertedProcess] = await tx
        .insert(onboardingProcessTable)
        .values({
          userId: newUser.id,
          businessGoalsId: insertedBusinessGoals.id,
          isRegistered: false,
          step: 1,
          displayBusinessInterest,
          isWeekOneComplete: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning()

      return {
        userId: newUser.id,
        processId: insertedProcess.id,
        businessGoalsId: insertedBusinessGoals.id,
      }
    })

    // Send welcome email
    const emailResult = await sendWelcomeEmail(
      { email, fullName, tempPassword },
      SENDGRID_KEY
    )

    if (!emailResult.success) {
      emailError = emailResult.error
    }

    // Return success with optional email warning
    return {
      success: true,
      data: result,
      ...(emailError && {
        error: `User and process created successfully, but ${emailError}.`,
      }),
    }
  } catch (error) {
    // Rollback Stripe customer on database failure
    await deleteStripeCustomer(stripeCustomerId, stripeSecretKey)
    throw error
  }
}

export const createProcess = async (
  data: CreateProcessData
): Promise<CreateProcessResponse> => {
  try {
    const {
      fullName,
      email,
      businessGoals: customBusinessGoals,
      displayBusinessInterest,
    } = data

    // Validate input
    if (!email) {
      return { success: false, error: "Email is required" }
    }

    // Validate environment variables
    const {
      SENDGRID_KEY,
      stripeSecretKey,
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE,
    } = validateEnvironment()

    // Check if user already exists
    const existingUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.email, email),
    })

    if (existingUser) {
      // For existing users: only create new process and business goals
      return await createProcessForExistingUser(
        existingUser.id,
        customBusinessGoals,
        displayBusinessInterest
      )
    } else {
      // For new users: create user account, then process and business goals
      return await createProcessForNewUser(
        { email, fullName: fullName || email.split("@")[0] },
        customBusinessGoals,
        { SENDGRID_KEY, stripeSecretKey, SUPABASE_URL, SUPABASE_SERVICE_ROLE },
        displayBusinessInterest
      )
    }
  } catch (error) {
    console.error("Process creation failed:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Process creation failed",
    }
  }
}
