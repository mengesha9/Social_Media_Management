"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { db, usersTable } from "@squib/db"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { eq } from "drizzle-orm"
import Stripe from "stripe"
import { onboardingProcessTable } from "../../../../packages/db/src/schema/user/user-schema"

export const createProcess = async (data: {
  fullName: string
  email: string
}): Promise<{ error?: string; success?: boolean }> => {
  try {
    const { fullName, email } = data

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

    if (!email || !fullName) {
      throw new Error("Email or full name is not set")
    }

    // Generate a temporary password that meets all requirements:
    // - At least 15 characters
    // - At least one capital letter
    // - At least one number
    // - At least one special character
    const lowercase = "abcdefghijklmnopqrstuvwxyz"
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const numbers = "0123456789"
    const special = "!@#$%^&*()_-+=<>?"

    // Ensure we have at least one of each required character type
    const requiredChars = [
      uppercase[Math.floor(Math.random() * uppercase.length)],
      numbers[Math.floor(Math.random() * numbers.length)],
      special[Math.floor(Math.random() * special.length)],
    ]

    // Add 12 more random characters to make password 15 characters long
    const allChars = lowercase + uppercase + numbers + special
    let remainingChars = ""
    for (let i = 0; i < 12; i++) {
      remainingChars += allChars[Math.floor(Math.random() * allChars.length)]
    }

    // Combine and shuffle
    const tempPasswordArray = [...requiredChars, ...remainingChars].sort(
      () => Math.random() - 0.5
    )
    const tempPassword = tempPasswordArray.join("")

    let emailError: string | undefined

    // Create stripe client
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2025-02-24.acacia",
    })

    // Create customer in stripe first
    let customer: Stripe.Customer | null = null
    try {
      customer = await stripe.customers.create({
        email: email,
        name: fullName,
      })
      if (!customer) {
        throw new Error("Failed to create Stripe customer")
      }
    } catch (error) {
      console.error("Stripe customer creation error:", error)
      throw new Error("Failed to create Stripe customer")
    }

    console.log("customer", customer)

    // Get timezone
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

    // Try a different approach - using signUp with service role instead of admin.createUser
    const adminClient = createSupabaseClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        }
      }
    )

    // Start a transaction
    await db.transaction(async (tx) => {
      // Use signUp method with service role client
      const res = await adminClient.auth.signUp({
        email: email,
        password: tempPassword,
        options: {
          data: {
            full_name: fullName,
            email: email,
            isPending: true,
            stripe_customer_id: customer?.id,
            timezone: timezone,
            onboard_complete: false,
            pending_access: 3,
            isRegistered: false,
          },
        },
      })

      if (res.error) {
        // Rollback Stripe customer creation if Supabase fails
        if (customer) {
          await stripe.customers.del(customer.id)
        }
        throw new Error(`Supabase create user error: ${res.error.message}`)
      }

      if (!res.data.user) {
        // Rollback Stripe customer creation if user isn't created
        if (customer) {
          await stripe.customers.del(customer.id)
        }
        throw new Error("User not created")
      }

      console.log("res.data.user", res.data.user)

      // Get the user from database by email
      const user = await tx.query.usersTable.findFirst({
        where: eq(usersTable.email, email),
      })

      if (!user?.id) {
        throw new Error("Failed to get user ID - user not found")
      }

      // Create onboarding process
      await tx.insert(onboardingProcessTable).values({
        userId: user.id,
        isRegistered: false,
        step: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      try {
        // Send welcome email
        const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${SENDGRID_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            personalizations: [
              {
                to: [{ email: data.email, name: data.fullName }],
                subject: "Welcome to Squib - Your Account Details",
              },
            ],
            from: {
              email: "matt@heysquib.com",
              name: "Agents by Squib",
            },
            content: [
              {
                type: "text/html",
                value: `
                      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <h2>Welcome to Squib!</h2>
                        <p>Hello ${data.fullName},</p>
                        <p>Your account has been created with the following credentials:</p>
                        <div style="background-color: #f3f4f6; padding: 20px; border-radius: 4px; margin: 20px 0;">
                          <p><strong>Email:</strong> ${data.email}</p>
                          <p><strong>Temporary Password:</strong> ${tempPassword}</p>
                        </div>
                        <p>Please log in using these credentials and change your password immediately for security purposes.</p>
                        <p>If you didn't request this account, please contact us immediately.</p>
                      </div>
                    `,
              },
            ],
          }),
        })

        if (!response.ok) {
          // We don't throw here, just record the error but let the transaction complete
          emailError = `Failed to send welcome email: ${response.statusText}`
        }
      } catch (error) {
        // Record email error but don't fail the transaction
        emailError =
          error instanceof Error
            ? `Email sending error: ${error.message}`
            : "Unknown error sending email"
      }
    })

    // If there was an email error but the rest succeeded, return partial success
    if (emailError) {
      return {
        success: true,
        error: `User and process created, but ${emailError}. Please provide them their credentials manually.`,
      }
    }

    return { success: true }
  } catch (error) {
    console.error("Process creation failed:", error)
    return {
      error: error instanceof Error ? error.message : "Process creation failed",
    }
  }
}
