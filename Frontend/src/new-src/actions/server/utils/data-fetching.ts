"use server"

import { db } from "@/db"
import { usersTable } from "@/db/schema"
import { getUserInfo, UserInfo } from "@/lib/database/user/getUserInfo"
import { getAgents } from "@/new-src/actions/server/agents"
import {
  getProfileCompletion
} from "@/new-src/actions/server/auth"
import {
  getDashboardMetrics,
  getRecentActivities,
} from "@/new-src/actions/server/overview"
import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { ProfileCompletion } from "@/new-src/actions/types/auth"
import {
  DashboardMetrics,
  RecentActivity,
} from "@/new-src/actions/types/overview"
import { validateServerEnvVars } from "@/new-src/utils/env"
import { eq } from "drizzle-orm"
import { notFound } from "next/navigation"
import { cache } from "react"
import Stripe from "stripe"
import { Invoice } from "../../types/subscription"
import {
  createServerAbortController,
  fetchFromServer,
} from "./fetch-server-utils"

/**
 * Fetch with authentication and error handling for server components
 * Optimized for serverless environments with automatic retries
 */
export async function fetchDataWithAuth<T>(
  url: string,
  options: RequestInit = {},
  defaultValue: T,
  signal?: AbortSignal,
  priority: number = 1 // Lower number = higher priority
): Promise<T> {
  // Configure retry parameters based on priority
  const maxRetries = priority === 0 ? 3 : priority === 1 ? 2 : 1

  try {
    await validateServerEnvVars()

    // Add headers for Vercel analytics and metrics
    const enhancedOptions = {
      ...options,
      headers: {
        ...options.headers,
        "x-vercel-ip-country": "true", // Enable country detection
        "x-priority": String(priority), // Custom header to track priority
      },
      signal,
    }

    // Use the consolidated fetchFromServer with proper retries
    const response = await fetchFromServer(
      url,
      enhancedOptions,
      30000, // 30 second timeout
      true, // Require authentication
      maxRetries // Use priority-based retry count
    )

    if (!response.ok) {
      console.error(
        `Error fetching data: ${response.status} ${response.statusText}`
      )
      return defaultValue
    }

    return await response.json()
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      console.error("Request aborted:", error)
      return defaultValue
    }

    console.error("Error in fetchDataWithAuth:", error)
    return defaultValue
  }
}

/**
 * Common data needed across multiple dashboard pages
 */
export type CommonDashboardData = {
  userId: string
  isVerified: boolean
  profileCompletion: ProfileCompletion
}

/**
 * Fetch common data needed across multiple dashboard pages with React cache
 * Optimized for Vercel serverless deployment
 */
export const fetchCommonDashboardData = cache(
  async (
    signal?: AbortSignal,
    timeoutMs: number = 30000
  ): Promise<CommonDashboardData> => {
    // Create abort controller if not provided
    let controllerObj = undefined
    if (!signal) {
      controllerObj = await createServerAbortController(timeoutMs)
    }

    try {
      // Get the user ID first with high priority
      const user = await getUserInfo()
      if (!user) {
        throw new Error("User not found")
      }

      // Validate environment variables in parallel with other operations
      const envValidationPromise = validateServerEnvVars()

      // Fetch profile data in parallel
      const [profileCompletion] = await Promise.all([
        getProfileCompletion(),
        envValidationPromise, // ensure environment variables are validated
      ])

      return {
        userId: user.id,
        isVerified: user.emailVerified,
        profileCompletion,
      }
    } finally {
      // Clean up if we created our own controller
      if (controllerObj) {
        controllerObj.clear()
      }
    }
  }
)

/**
 * Fetch data needed for the overview page with Vercel-optimized data loading
 */
export async function fetchOverviewPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000,
  forceRefresh: boolean = false // Flag to force refresh all data
): Promise<{
  common: CommonDashboardData
  metrics: DashboardMetrics
  agents: Agent[]
  agentStatus: AgentStatus
  recentActivities: RecentActivity[]
}> {
  // Create abort controller if not provided
  let controllerObj = undefined
  let abortSignal = signal

  if (!signal) {
    controllerObj = await createServerAbortController(timeoutMs)
    abortSignal = controllerObj.signal
  }

  try {
    // Start the common data fetch early with highest priority
    const commonPromise = fetchCommonDashboardData(abortSignal)

    // Await common data to get userId
    const common = await commonPromise

    // Start all data fetches in parallel with skip cache option if forceRefresh
    const dashboardMetricsPromise = getDashboardMetrics(
      common.userId,
      abortSignal,
      forceRefresh
    )

    // Fetch less critical data with lower priority to prioritize metrics
    const agentsPromise = getAgents(common.userId, abortSignal)
    const recentActivitiesPromise = getRecentActivities(
      common.userId,
      abortSignal,
      forceRefresh
    )

    // Wait for all promises to resolve
    const [dashboardMetrics, agents, recentActivities] = await Promise.all([
      dashboardMetricsPromise,
      agentsPromise,
      recentActivitiesPromise,
    ])

    // Handle potential errors
    if (!dashboardMetrics.success) {
      console.error("Error fetching dashboard metrics:", dashboardMetrics.error)
    }

    if (!agents.success) {
      console.error("Error fetching agents:", agents.error)
    }

    if (!recentActivities.success) {
      console.error("Error fetching recent activities:", recentActivities.error)
    }

    return {
      common,
      metrics: dashboardMetrics.metrics,
      agents: agents.agents,
      agentStatus: agents.agentStatus,
      recentActivities: recentActivities.recentActivities,
    }
  } finally {
    // Clean up if we created our own controller
    if (controllerObj) {
      controllerObj.clear()
    }
  }
}

/**
 * Fetch data needed for the agents page with optimized Vercel edge caching
 */
export async function fetchAgentsPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000
): Promise<{
  common: CommonDashboardData
  agents: Agent[]
  agentStatus: AgentStatus
}> {
  // Create abort controller if not provided
  let controllerObj = undefined
  let abortSignal = signal

  if (!signal) {
    controllerObj = await createServerAbortController(timeoutMs)
    abortSignal = controllerObj.signal
  }

  try {
    // Start common data fetch with high priority
    const commonPromise = fetchCommonDashboardData(abortSignal)

    // Get the common data first to ensure we have the user ID
    const common = await commonPromise

    // Fetch agents data with medium priority
    const agentsResult = await getAgents(common.userId, abortSignal)

    if (!agentsResult.success) {
      console.error("Error fetching agents:", agentsResult.error)
      notFound()
    }

    return {
      common,
      agents: agentsResult.agents,
      agentStatus: agentsResult.agentStatus,
    }
  } finally {
    // Clean up if we created our own controller
    if (controllerObj) {
      controllerObj.clear()
    }
  }
}

export async function fetchSettingsPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000
): Promise<{
  success: boolean
  error?: string
  isVerified?: boolean
  user?: UserInfo
  billingInfo?: Invoice
  runningAgents?: string[]
}> {
  // Create abort controller if not provided
  let controllerObj = undefined
  let abortSignal = signal

  if (!signal) {
    controllerObj = await createServerAbortController(timeoutMs)
    abortSignal = controllerObj.signal
  }

  try {
    // Fetch data in parallel, handling abort signal
    const userPromise = getUserInfo()

    const [user] = await Promise.all([userPromise])

    if (!user) {
      return {
        success: false,
        error: "User not found",
      }
    }

    const subscriptionUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, user.id),
      with: {
        agents: true,
        subscriptions: true,
        agentRuntimeSessions: true,
        ongoingAgentRuntimeSessions: true,
      },
    })

    console.log("subscriptionUser", subscriptionUser)

    const agentsResult = await getAgents(user.id)

    const runningAgents = Object.keys(agentsResult.agentStatus).filter(
      (key) => agentsResult.agentStatus[key]
    )

    if (subscriptionUser?.plan === "free") {
      return {
        success: true,
        isVerified: user.emailVerified,
        user: user,
        billingInfo: {
          type: "free",
          items: [],
        },
        runningAgents: runningAgents,
      }
    }

    const sk = process.env.STRIPE_SK
    const ADDITIONAL_AGENT_PRICE_ID =
      process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

    if (!sk) {
      console.error("Stripe secret key not found")
      return {
        success: true,
        isVerified: user.emailVerified,
        user: user,
        billingInfo: {
          type: "free",
          items: [],
        },
        runningAgents: runningAgents,
      }
    }

    const stripe = new Stripe(sk, {
      apiVersion: "2025-02-24.acacia",
    })

    if (!stripe) {
      console.error("Stripe not found")
      return {
        success: true,
        isVerified: user.emailVerified,
        user: user,
        billingInfo: {
          type: "free",
          items: [],
        },
        runningAgents: runningAgents,
      }
    }

    let invoice: Invoice | null = null
    if (subscriptionUser?.plan === "hourly") {
      const subscriberStripeId = subscriptionUser.stripeCustomerId
      const stripeInvoice = await stripe.invoices.retrieveUpcoming({
        customer: subscriberStripeId,
      })

      invoice = {
        type: "hourly",
        items: stripeInvoice.lines.data.map((item) => {
          const isFlatFee =
            item.description === "Squib Hourly Access (at $50.00 / month)"
          return {
            subscriptionId: item.id,
            period_end: new Date(item.period.end * 1000),
            description: isFlatFee ? "Hourly Plan" : "Usage Cost",
            amount: isFlatFee ? item.amount : 28.33,
            quantity: isFlatFee ? 1 : item.quantity || 0,
          }
        }),
      }
    }

    if (subscriptionUser?.plan === "monthly") {
      const subs = subscriptionUser.subscriptions.filter(
        (item) => item.subscriptionStatus === "active"
      )
      invoice = {
        type: "monthly",
        items: subs
          .map((item) => ({
            subscriptionId: item.subscriptionId,
            period_end: item.periodEnd,
            description:
              item.priceId === ADDITIONAL_AGENT_PRICE_ID
                ? "Additional Agent"
                : "Growth Plan",
            amount: item.priceId === ADDITIONAL_AGENT_PRICE_ID ? 75000 : 200000,
            quantity: 1,
          }))
          .sort((a, b) => a.period_end.getTime() - b.period_end.getTime()),
      }
    }

    if (!invoice) {
      return {
        success: true,
        isVerified: user.emailVerified,
        user: user,
        billingInfo: { type: "free", items: [] },
        runningAgents: runningAgents,
      }
    }

    // Ensure we can abort if needed
    if (abortSignal) {
      abortSignal.addEventListener("abort", () => {
        // Handle abort event if needed
        console.log("Settings page data fetch aborted")
      })
    }

    return {
      success: true,
      isVerified: user.emailVerified,
      user: user,
      billingInfo: invoice,
      runningAgents: runningAgents,
    }
  } finally {
    // Clean up if we created our own controller
    if (controllerObj) {
      controllerObj.clear()
    }
  }
}
