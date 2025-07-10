"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import Stripe from "stripe"
import { z } from "zod"
import { db, usersTable, userProxyTable, eq } from "@squib/db"

type RegistrationData = z.infer<typeof signUpSchema>

interface LocationData {
  region?: string
  country?: string
  city?: string
  timezone?: string
}

// Proxy pool assignment logic
function assignProxyPool(country?: string, region?: string): string {
  if (!country) {
    return "global"
  }

  const countryCode = country.toUpperCase()

  // Handle US states specifically
  if (countryCode === "US" && region) {
    const stateCode = region.toUpperCase()

    const westStates = [
      "CA",
      "OR",
      "WA",
      "NV",
      "AZ",
      "UT",
      "ID",
      "MT",
      "WY",
      "CO",
      "NM",
      "AK",
      "HI",
    ]
    const eastStates = [
      "NY",
      "NJ",
      "PA",
      "DE",
      "MD",
      "VA",
      "WV",
      "NC",
      "SC",
      "GA",
      "FL",
      "CT",
      "RI",
      "MA",
      "VT",
      "NH",
      "ME",
      "DC",
    ]

    if (westStates.includes(stateCode)) {
      return "us-west"
    } else if (eastStates.includes(stateCode)) {
      return "us-east"
    } else {
      return "us-central"
    }
  }

  // Handle other countries
  const countryToPool: Record<string, string> = {
    CA: "canada",
    GB: "uk",
    UK: "uk",
    FR: "eu-west",
    ES: "eu-west",
    PT: "eu-west",
    IE: "eu-west",
    NL: "eu-west",
    BE: "eu-west",
    LU: "eu-west",
    DE: "eu-central",
    AT: "eu-central",
    CH: "eu-central",
    PL: "eu-central",
    CZ: "eu-central",
    SK: "eu-central",
    HU: "eu-central",
    SI: "eu-central",
    HR: "eu-central",
    SE: "eu-north",
    NO: "eu-north",
    DK: "eu-north",
    FI: "eu-north",
    IS: "eu-north",
    AU: "au-nz",
    NZ: "au-nz",
  }

  return countryToPool[countryCode] || "global"
}

export default async function registerUser(
  values: RegistrationData,
  isRegistered: boolean = true,
  locationData?: LocationData
) {
  const stripeSk = getPrivateEnv("STRIPE_SK")
  if (!stripeSk) {
    console.error("STRIPE_SK is not set")
    return { data: null, error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(stripeSk, {
    apiVersion: "2025-02-24.acacia",
  })

  if (!stripe) {
    console.error("Failed to create stripe")
    return { data: null, error: "Failed to create stripe" }
  }

  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    console.error("Invalid input data:", validationResult.error)
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  const timezone =
    locationData?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone

  let customer: Stripe.Customer | null = null
  try {
    customer = await stripe.customers.create({
      email: userData.email,
      name: userData.fullName,
    })
    if (!customer) {
      console.error("Failed to create stripe customer")
      return { data: null, error: "Failed to create stripe customer" }
    }

    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          stripe_customer_id: customer.id,
          timezone,
          pending_access: 0,
          onboard_complete: false,
          isRegistered,
          we_verified_email: false,
        },
      },
    })

    if (response.error) {
      console.error("Supabase create user error:", response.error)
      throw new Error(response.error.code)
    }

    if (!response.data.user) {
      console.error("User not created")
      throw new Error("User not created")
    }

    // Store user proxy information if location data is available
    if (locationData && (locationData.country || locationData.region)) {
      try {
        const proxyPool = assignProxyPool(
          locationData.country,
          locationData.region
        )

        await db.insert(userProxyTable).values({
          userId: response.data.user.id,
          locationRegion: locationData.region || "",
          locationCountry: locationData.country || "",
          proxyPool: proxyPool,
        })

        console.log(
          `Assigned proxy pool '${proxyPool}' to user ${response.data.user.id} from ${locationData.country}/${locationData.region}`
        )
      } catch (proxyError) {
        console.error("Failed to save user proxy data:", proxyError)
        // Don't fail registration if proxy assignment fails
      }
    }

    if (process.env.NODE_ENV === "production") {
      sendRegisterMessage(response.data.user)
    }

    return { data: true, error: null }
  } catch (error) {
    if (customer) {
      // cleanup
      await stripe.customers.del(customer.id)
    }
    console.error("Failed to create user account", error)
    if (error instanceof Error) {
      return { data: null, error: error.message }
    }
    return { data: null, error: "Failed to create user account" }
  }
}
