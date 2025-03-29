import { useToast } from "@/hooks/use-toast"
import { User } from "@supabase/supabase-js"
import { useCallback, useEffect, useReducer, useState } from "react"
import { dataPlans } from "./data/data"
import { fetchActions } from "./fetches"
import {
  getAgentRecommendations,
  getRedirectUrls,
  getSubscriptionStatus,
  getUniqueRenewalDates,
} from "./helpers/subscription-helpers"
import { subscriptionReducer } from "./reducer/subscription-reducer"
import {
  FormattedHourlyUsage,
  StripeInvoice,
  StripeInvoiceLineItem,
} from "./types/billing-types"
import { PlanDetails, PlanType } from "./types/plan-types"
import { UserInfo } from "@/lib/database/user/getUserInfo"

/**
 * Plan objects for different subscription tiers
 */
const planObjects = {
  starter: {
    plan: "starter",
    type: PlanType.STARTER,
    agents: 1,
    planDetails: [
      {
        id: "agent-starter-1",
        name: "Free Agent",
        email: "free@example.com",
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    ],
    stats: {
      totalCost: 0,
      totalSaved: 0,
      averageResponseTime: 1.0,
      totalChats: 10,
      hoursUsed: 5,
      hoursLimit: 10,
      currentMonthUsage: 0,
      nextBillingAmount: 0,
      usagePercentage: 50,
    },
    nextPaymentDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    testimonial: ["Started with Free Plan", "Created first agent"],
    templates: {
      count: 1,
      limit: 1,
      details: [],
    },
  },
  basic: {
    plan: "basic",
    type: PlanType.HOURLY,
    agents: 1,
    planDetails: [
      {
        id: "agent-basic-1",
        name: "Hourly Agent",
        email: "hourly@example.com",
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    ],
    stats: {
      totalCost: 50,
      totalSaved: 20,
      averageResponseTime: 1.2,
      totalChats: 25,
      hoursUsed: 15,
      hoursLimit: 40,
      currentMonthUsage: 305.0,
      nextBillingAmount: 350.0,
      usagePercentage: 37.5,
    },
    nextPaymentDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    testimonial: ["Started with Basic Plan", "First agent created"],
    subscriptionId: "sub_basic123",
    customerId: "cus_basic123",
    templates: {
      count: 3,
      limit: 5,
      details: [],
    },
  },
  growth: {
    plan: "growth",
    type: PlanType.MONTHLY,
    agents: 3,
    planDetails: [
      {
        id: "agent-growth-1",
        name: "Primary Agent",
        email: "primary@example.com",
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      {
        id: "agent-growth-2",
        name: "Secondary Agent",
        email: "secondary@example.com",
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      {
        id: "agent-growth-3",
        name: "Support Agent",
        email: "support@example.com",
        renewalDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    ],
    stats: {
      totalCost: 2000,
      totalSaved: 500,
      averageResponseTime: 0.8,
      totalChats: 150,
      hoursUsed: 80,
      hoursLimit: 0,
      currentMonthUsage: 2000.0,
      nextBillingAmount: 2000.0,
      usagePercentage: 80,
    },
    nextPaymentDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    testimonial: ["Upgraded to Growth Plan", "Added multiple agents"],
    subscriptionId: "sub_growth123",
    customerId: "cus_growth123",
    templates: {
      count: 12,
      limit: 20,
      details: [],
    },
  },
}

/**
 * Initial state for the subscription hook
 */
const initialState: PlanDetails = planObjects.growth

/**
 * Hook for managing subscription data and functionality
 */
export const useSubscription = ({ user }: { user?: UserInfo | null }) => {
  const { toast } = useToast()
  // State management
  const [planDetails, dispatch] = useReducer(subscriptionReducer, initialState)
  const [isLoading, setIsLoading] = useState(true)
  const [showReduceDialog, setShowReduceDialog] = useState(false)
  const [agentsToReduce, setAgentsToReduce] = useState<number>(0)
  const [hourlyUsage, setHourlyUsage] = useState<FormattedHourlyUsage | null>(
    null
  )
  const [remainingDays, setRemainingDays] = useState<number | null>(null)
  const [isCancelled, setIsCancelled] = useState(false)
  const [renewalDates, setRenewalDates] = useState<Record<string, Date>>({})

  // Calculate subscription status
  const status = getSubscriptionStatus(planDetails)

  /**
   * Check if the current plan is a paid plan
   */
  const isPaidPlan = useCallback(() => {
    return planDetails.type !== PlanType.STARTER
  }, [planDetails.type])

  /**
   * Check if billing information should be shown
   */
  const shouldShowBilling = useCallback(() => {
    return isPaidPlan()
  }, [isPaidPlan])

  // Load subscription data at startup
  useEffect(() => {
    const loadSubscriptionData = async () => {
      setIsLoading(true)
      try {
        if (!user?.email) {
          console.log("No authenticated user found")
          toast({
            title: "Authentication Required",
            description: "Please sign in to manage your subscription.",
            variant: "destructive",
          })
          // Set default starter plan for unauthenticated users
          const defaultPlan = { ...dataPlans.growth }
          delete defaultPlan.email
          dispatch({ type: "SET_PLAN_DETAILS", payload: defaultPlan })
          setIsLoading(false)
          return
        }

        // Get subscription data from Stripe
        const subscriptionDataJson = await fetchActions.getSubscriptionInfo(
          user.id
        )
        if (subscriptionDataJson) {
          try {
            const subscriptionData = JSON.parse(subscriptionDataJson as string)
            // Add user email to subscription data
            subscriptionData.email = user.email
            dispatch({ type: "SET_PLAN_DETAILS", payload: subscriptionData })

            // Initialize renewal dates from agent details
            if (
              subscriptionData.planDetails &&
              subscriptionData.planDetails.length > 0
            ) {
              const initialRenewalDates: Record<string, Date> = {}

              subscriptionData.planDetails.forEach(
                (agent: {
                  id: string
                  renewalDate: string | Date
                  name: string
                  email: string
                }) => {
                  if (agent.id && agent.renewalDate) {
                    // Parse date strings to Date objects
                    if (typeof agent.renewalDate === "string") {
                      initialRenewalDates[agent.id] = new Date(
                        agent.renewalDate
                      )
                    } else if (agent.renewalDate instanceof Date) {
                      initialRenewalDates[agent.id] = agent.renewalDate
                    }
                  }
                }
              )

              setRenewalDates(initialRenewalDates)
            }

            // If hourly, load usage data
            if (
              subscriptionData.type === PlanType.HOURLY &&
              subscriptionData.subscriptionId
            ) {
              loadHourlyData(subscriptionData.subscriptionId)
            }

            // If we have an active subscription, get remaining days
            if (subscriptionData.subscriptionId) {
              loadRemainingDays(subscriptionData.subscriptionId)
            }
          } catch (parseError) {
            console.error("Error parsing subscription data:", parseError)
            // Fall back to starter plan if parsing fails
            dispatch({ type: "SET_PLAN_DETAILS", payload: dataPlans.starter })
          }
        }
      } catch (error) {
        console.error("Failed to load subscription data:", error)
        toast({
          title: "Error Loading Subscription",
          description:
            "Failed to load your subscription details. Please try again.",
          variant: "destructive",
        })
        // Fallback to mock data for testing
        const mockPlan = dataPlans.starter
        dispatch({ type: "SET_PLAN_DETAILS", payload: mockPlan })
      } finally {
        setIsLoading(false)
      }
    }

    loadSubscriptionData()
  }, [])

  /**
   * Load hourly usage data for a subscription
   */
  const loadHourlyData = async (subscriptionId: string) => {
    try {
      console.log(`Loading hourly data for subscription: ${subscriptionId}`)

      const result = await fetchActions.getHourlyInvoice(subscriptionId)

      if (result && result.data) {
        // For Stripe invoice data, we need to safely access potentially undefined properties
        // Create a more type-safe approach

        // Safely extract invoice data from Stripe response
        const invoiceData = result.data as unknown as StripeInvoice

        // Create a formatted version that matches our app's expected structure
        const enhancedUsage: FormattedHourlyUsage = {
          totalAmount: 0, // Default value
          currency: invoiceData.currency?.toUpperCase() || "USD",
          periods: [],
          cycleStartDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
          cycleEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
          isProrated: false,
          averageDailyUsage: 0, // Default value
        }

        // Extract line items if they exist
        if (
          invoiceData.lines &&
          invoiceData.lines.data &&
          Array.isArray(invoiceData.lines.data)
        ) {
          // Calculate total amount from invoice lines
          enhancedUsage.totalAmount = invoiceData.lines.data.reduce(
            (acc: number, line: StripeInvoiceLineItem) =>
              acc + (line.amount || 0) / 100,
            0 // Convert from cents to dollars
          )

          // Create periods from invoice lines
          enhancedUsage.periods = invoiceData.lines.data.map(
            (line: StripeInvoiceLineItem) => {
              // Ensure period data exists
              const startTime = line.period?.start
                ? new Date(line.period.start * 1000)
                : new Date()
              const endTime = line.period?.end
                ? new Date(line.period.end * 1000)
                : new Date()

              return {
                startDate: startTime,
                endDate: endTime,
                amount: (line.amount || 0) / 100, // Convert from cents to dollars
                hours: Math.round((line.amount || 0) / 1700), // Estimate hours based on $17/hour
                description: line.description || "Usage",
              }
            }
          )

          // Update cycle dates if we have periods
          if (enhancedUsage.periods.length > 0) {
            enhancedUsage.cycleStartDate = enhancedUsage.periods[0].startDate
            enhancedUsage.cycleEndDate =
              enhancedUsage.periods[enhancedUsage.periods.length - 1].endDate
          }

          // Update average daily usage
          const daysDiff = Math.max(
            1,
            Math.ceil(
              (enhancedUsage.cycleEndDate?.getTime() || Date.now()) -
                (enhancedUsage.cycleStartDate?.getTime() ||
                  Date.now() - 30 * 24 * 60 * 60 * 1000)
            ) /
              (1000 * 60 * 60 * 24)
          )
          enhancedUsage.averageDailyUsage = enhancedUsage.totalAmount / daysDiff
        } else {
          console.warn("No line items in invoice data, using default values")

          // Create some default periods if none exist
          enhancedUsage.periods = [
            {
              startDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
              endDate: new Date(),
              amount: 30, // $30
              hours: 2,
              description: "Usage for current period",
            },
          ]

          enhancedUsage.totalAmount = 30
          enhancedUsage.averageDailyUsage = 1
        }

        setHourlyUsage(enhancedUsage)

        // Update stats with current usage data
        if (planDetails.stats) {
          const hoursUsed = planDetails.stats.hoursUsed || 0
          const hoursLimit = planDetails.stats.hoursLimit || 0

          dispatch({
            type: "SET_PLAN_DETAILS",
            payload: {
              ...planDetails,
              stats: {
                ...planDetails.stats,
                currentMonthUsage: enhancedUsage.totalAmount,
                nextBillingAmount: enhancedUsage.totalAmount * 1.1, // Estimated next bill (10% increase)
                usagePercentage:
                  hoursLimit > 0 ? (hoursUsed / hoursLimit) * 100 : undefined,
              },
            },
          })
        }
      } else {
        console.warn(
          "No hourly data returned from Stripe API, using default values"
        )
        provideFallbackHourlyData()
      }
    } catch (error) {
      console.error("Failed to load hourly usage:", error)
      provideFallbackHourlyData()
    }
  }

  /**
   * Provide fallback hourly usage data when API fails
   */
  const provideFallbackHourlyData = () => {
    const fallbackUsage: FormattedHourlyUsage = {
      totalAmount: 50, // $50
      currency: "USD",
      periods: [
        {
          startDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
          endDate: new Date(),
          amount: 30,
          hours: 2,
          description: "Usage for recent period",
        },
        {
          startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          endDate: new Date(Date.now() - 16 * 24 * 60 * 60 * 1000),
          amount: 20,
          hours: 1,
          description: "Usage for earlier period",
        },
      ],
      cycleStartDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      cycleEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isProrated: false,
      averageDailyUsage: 1.67,
    }

    setHourlyUsage(fallbackUsage)

    if (planDetails.stats) {
      dispatch({
        type: "SET_PLAN_DETAILS",
        payload: {
          ...planDetails,
          stats: {
            ...planDetails.stats,
            currentMonthUsage: fallbackUsage.totalAmount,
            nextBillingAmount: 55, // Estimated next bill
            usagePercentage: 37.5, // 15/40 * 100 (default values)
          },
        },
      })
    }
  }

  /**
   * Load remaining days for a subscription
   */
  const loadRemainingDays = async (subscriptionId: string) => {
    try {
      console.log(`Loading remaining days for subscription: ${subscriptionId}`)

      const days = await fetchActions.getRemainingDays(subscriptionId)

      if (days !== null && days !== undefined) {
        setRemainingDays(days)

        // If there are remaining days, it means the subscription is cancelled
        // but still active until the end of the period
        if (days > 0) {
          setIsCancelled(true)
        }
      } else {
        console.warn(
          "No remaining days data returned from API, using default value"
        )
        // Default to null to indicate no cancellation
        setRemainingDays(null)
        // Do not change isCancelled state - subscription is not cancelled
      }
    } catch (error) {
      console.error("Failed to load remaining days:", error)
      // Set remaining days to null but do not change cancelled state
      setRemainingDays(null)
    }
  }

  /**
   * Update the subscription plan
   */
  const handleUpdatePlan = async (planType: PlanType) => {
    if (!planDetails.email) {
      console.error("No email available for checkout")
      toast({
        title: "Unable to Update Plan",
        description: "Please sign in to update your subscription plan.",
        variant: "destructive",
      })
      return
    }

    try {
      setIsLoading(true)

      // Reset cancellation status when changing plans
      setIsCancelled(false)

      // Use existing checkout function from stripe.ts
      const type = planType === PlanType.HOURLY ? "hourly" : "monthly"
      const { origin } = window.location
      const { success, cancel } = getRedirectUrls(origin)

      // Call the checkout function and handle the response
      try {
        const checkoutResult = await fetchActions.checkout({
          email: planDetails.email,
          type,
          currentSubscriptionId: planDetails.subscriptionId,
          currentCustomerId: planDetails.customerId,
          redirectUrl: success,
          cancelUrl: cancel,
        })

        // Parse the Stripe session JSON response if it's a string
        let session
        if (typeof checkoutResult === "string") {
          try {
            session = JSON.parse(checkoutResult)
          } catch (parseError) {
            console.error("Error parsing checkout response:", parseError)
            throw new Error("Invalid checkout response")
          }
        } else {
          session = checkoutResult
        }

        // Check for a checkout URL and redirect
        if (session && typeof session === "object") {
          if (session.url) {
            window.location.href = session.url
            return // Stop execution once redirected
          } else if (session.checkoutUrl) {
            window.location.href = session.checkoutUrl
            return // Stop execution once redirected
          }
        }
      } catch (error) {
        console.error("Error creating checkout session:", error)
      }

      // If we reach here, we're using mock data or the checkout failed
      // For testing only - in production the redirect would happen
      const newPlanKey = planType === PlanType.HOURLY ? "basic" : "growth"
      dispatch({ type: "SET_PLAN_DETAILS", payload: dataPlans[newPlanKey] })

      // If hourly, load usage data
      if (
        planType === PlanType.HOURLY &&
        dataPlans[newPlanKey].subscriptionId
      ) {
        loadHourlyData(dataPlans[newPlanKey].subscriptionId!)
      }

      // Get remaining days for the new subscription
      if (dataPlans[newPlanKey].subscriptionId) {
        loadRemainingDays(dataPlans[newPlanKey].subscriptionId!)
      }
    } catch (error) {
      console.error("Failed to update plan:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Add a new agent to the subscription
   */
  const handleAddAgent = async () => {
    if (!planDetails.email) {
      console.error("No email available for adding agent")
      toast({
        title: "Unable to Add Agent",
        description: "Please sign in to add an agent to your subscription.",
        variant: "destructive",
      })
      return
    }

    try {
      setIsLoading(true)

      const { origin } = window.location
      const { success, cancel } = getRedirectUrls(origin)

      // Use existing addAdditionalAgent function from stripe.ts
      try {
        const addAgentResult = await fetchActions.addAgent(
          planDetails.email,
          planDetails.customerId || null,
          success,
          cancel
        )

        // Parse the Stripe session JSON response if it's a string
        let session
        if (typeof addAgentResult === "string") {
          try {
            session = JSON.parse(addAgentResult)
          } catch (parseError) {
            console.error("Error parsing addAgent response:", parseError)
            throw new Error("Invalid addAgent response")
          }
        } else {
          session = addAgentResult
        }

        // Check for a checkout URL and redirect
        if (session && typeof session === "object") {
          if (session.url) {
            window.location.href = session.url
            return // Stop execution once redirected
          } else if (session.checkoutUrl) {
            window.location.href = session.checkoutUrl
            return // Stop execution once redirected
          }
        }
      } catch (error) {
        console.error("Error creating add agent session:", error)
      }

      // If we reach here, we're using mock data or the checkout failed
      // For testing only - increment agent count
      dispatch({
        type: "UPDATE_AGENTS",
        payload: (planDetails.agents || 0) + 1,
      })
    } catch (error) {
      console.error("Failed to add agent:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Update the number of agents asynchronously
   */
  const updateAgentsAsync = async (totalAgents: number): Promise<number> => {
    const currentAgentCount = planDetails.agents || 0

    if (totalAgents < currentAgentCount) {
      setAgentsToReduce(totalAgents)
      setShowReduceDialog(true)
      return currentAgentCount
    }

    try {
      setIsLoading(true)

      // Call API to update agent count
      if (planDetails.subscriptionId) {
        const updateAgentData = JSON.stringify({
          subscriptionId: planDetails.subscriptionId,
          totalAgents: totalAgents,
        })

        try {
          const response = await fetchActions.updateAgentCount(updateAgentData)
          let result

          if (typeof response === "string") {
            try {
              result = JSON.parse(response)
            } catch (parseError) {
              console.error(
                "Error parsing updateAgentCount response:",
                parseError
              )
              throw new Error("Invalid updateAgentCount response")
            }
          } else {
            result = response
          }

          if (result && result.success) {
            dispatch({
              type: "UPDATE_AGENTS",
              payload: result.updatedAgentCount,
            })
            return result.updatedAgentCount
          }
        } catch (error) {
          console.error("Error updating agent count:", error)
          // Continue to fallback below
        }
      }

      // If we get here, just update the local state
      dispatch({ type: "UPDATE_AGENTS", payload: totalAgents })
      return totalAgents
    } catch (error) {
      console.error("Failed to update agent count:", error)
      return currentAgentCount
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Handle confirmation of agent reduction
   */
  const handleReduceConfirm = async (
    selectedAgents: string[],
    renewalDates: Record<string, Date>
  ) => {
    try {
      setIsLoading(true)

      // Convert Date objects to ISO strings for API
      const renewalDatesStrings: Record<string, string> = {}
      Object.keys(renewalDates).forEach((agentId) => {
        renewalDatesStrings[agentId] = renewalDates[agentId].toISOString()
      })

      // Call API to update agent selection and renewal dates
      if (planDetails.subscriptionId) {
        const reduceAgentData = JSON.stringify({
          subscriptionId: planDetails.subscriptionId,
          selectedAgents: selectedAgents,
          renewalDates: renewalDatesStrings,
        })

        try {
          const response = await fetchActions.reduceAgents(reduceAgentData)
          let result

          if (typeof response === "string") {
            try {
              result = JSON.parse(response)
            } catch (parseError) {
              console.error("Error parsing reduceAgents response:", parseError)
              throw new Error("Invalid reduceAgents response")
            }
          } else {
            result = response
          }

          if (result && result.success) {
            dispatch({
              type: "REDUCE_AGENTS",
              payload: { selectedAgents, renewalDates },
            })
          }
        } catch (error) {
          console.error("Error reducing agents:", error)
          // Continue to fallback below
        }
      } else {
        // If we don't have a subscription ID, just update the UI directly
        dispatch({
          type: "REDUCE_AGENTS",
          payload: { selectedAgents, renewalDates },
        })
      }

      setShowReduceDialog(false)
    } catch (error) {
      console.error("Failed to reduce agents:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Remove an agent subscription
   */
  const removeAgent = async (subscriptionId: string) => {
    try {
      setIsLoading(true)

      // Use existing removeAdditionalAgent function from stripe.ts
      try {
        await fetchActions.removeAgent(subscriptionId)

        // Update UI after successful removal
        dispatch({
          type: "UPDATE_AGENTS",
          payload: Math.max((planDetails.agents || 0) - 1, 0),
        })
      } catch (error) {
        console.error("Failed to remove agent via API:", error)
      }
    } catch (error) {
      console.error("Failed to remove agent:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Handle cancellation of a subscription
   * This cancels at the end of the current period
   */
  const handleCancelSubscription = async () => {
    try {
      if (!planDetails.subscriptionId) {
        console.error("No subscription ID available for cancellation")
        toast({
          title: "Unable to Cancel",
          description: "No active subscription found to cancel.",
          variant: "destructive",
        })
        return
      }

      setIsLoading(true)

      // Use existing cancelSubscription function from stripe.ts
      try {
        const result = await fetchActions.cancelSubscription(
          planDetails.subscriptionId
        )

        if (result) {
          // Set cancellation state
          setIsCancelled(true)

          // Get the remaining days from the subscription
          const daysRemaining = await fetchActions.getRemainingDays(
            planDetails.subscriptionId
          )
          setRemainingDays(daysRemaining || 30) // Default to 30 if not available

          // Add cancellation to testimonial
          const cancelDate = new Date()
          cancelDate.setDate(cancelDate.getDate() + (daysRemaining || 30))

          dispatch({
            type: "SET_PLAN_DETAILS",
            payload: {
              ...planDetails,
              testimonial: [
                `Cancelled subscription (active until ${cancelDate.toLocaleDateString()})`,
                ...planDetails.testimonial,
              ],
            },
          })
        }
      } catch (error) {
        console.error("Failed to cancel subscription via API:", error)
      }
    } catch (error) {
      console.error("Failed to cancel subscription:", error)
      toast({
        title: "Error Cancelling Subscription",
        description: "Failed to cancel your subscription. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Add a new template
   */
  const addTemplate = async (name: string) => {
    try {
      setIsLoading(true)

      // Call the API to add a template
      if (planDetails.subscriptionId) {
        const addTemplateData = JSON.stringify({
          name: name,
          subscriptionId: planDetails.subscriptionId,
        })

        const response = await fetchActions.addTemplate(addTemplateData)
        const result = JSON.parse(response as string)

        if (result && result.success && result.template) {
          // Add template using the returned data
          dispatch({
            type: "ADD_TEMPLATE",
            payload: { name: result.template.name },
          })

          // Add to testimonial
          dispatch({
            type: "SET_PLAN_DETAILS",
            payload: {
              ...planDetails,
              testimonial: [
                `Created template "${result.template.name}"`,
                ...planDetails.testimonial,
              ],
            },
          })

          return
        }
      }

      // If API call failed or we don't have a subscription ID, fall back to UI-only update
      dispatch({
        type: "ADD_TEMPLATE",
        payload: { name },
      })

      // Add to testimonial
      dispatch({
        type: "SET_PLAN_DETAILS",
        payload: {
          ...planDetails,
          testimonial: [
            `Created template "${name}"`,
            ...planDetails.testimonial,
          ],
        },
      })
    } catch (error) {
      console.error("Failed to add template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Remove a template
   */
  const removeTemplate = async (id: string) => {
    try {
      setIsLoading(true)

      // Get template name before removing
      const templateName =
        planDetails.templates?.details?.find((t) => t.id === id)?.name ||
        "template"

      // Call the API to remove a template
      if (planDetails.subscriptionId) {
        const removeTemplateData = JSON.stringify({
          id: id,
          subscriptionId: planDetails.subscriptionId,
        })

        const response = await fetchActions.removeTemplate(removeTemplateData)
        const result = JSON.parse(response as string)

        if (result && result.success) {
          // Remove template
          dispatch({
            type: "REMOVE_TEMPLATE",
            payload: { id },
          })

          // Add to testimonial
          dispatch({
            type: "SET_PLAN_DETAILS",
            payload: {
              ...planDetails,
              testimonial: [
                `Removed template "${templateName}"`,
                ...planDetails.testimonial,
              ],
            },
          })

          return
        }
      }

      // If API call failed or we don't have a subscription ID, fall back to UI-only update
      dispatch({
        type: "REMOVE_TEMPLATE",
        payload: { id },
      })

      // Add to testimonial
      dispatch({
        type: "SET_PLAN_DETAILS",
        payload: {
          ...planDetails,
          testimonial: [
            `Removed template "${templateName}"`,
            ...planDetails.testimonial,
          ],
        },
      })
    } catch (error) {
      console.error("Failed to remove template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Update a template
   */
  const updateTemplate = async (id: string, name: string) => {
    try {
      setIsLoading(true)

      // Get old template name before update
      const oldName =
        planDetails.templates?.details?.find((t) => t.id === id)?.name ||
        "template"

      // Call the API to update a template
      if (planDetails.subscriptionId) {
        const updateTemplateData = JSON.stringify({
          id: id,
          name: name,
          subscriptionId: planDetails.subscriptionId,
        })

        const response = await fetchActions.updateTemplate(updateTemplateData)
        const result = JSON.parse(response as string)

        if (result && result.success && result.template) {
          // Update template
          dispatch({
            type: "UPDATE_TEMPLATE",
            payload: { id, name: result.template.name },
          })

          // Add to testimonial
          dispatch({
            type: "SET_PLAN_DETAILS",
            payload: {
              ...planDetails,
              testimonial: [
                `Renamed template "${oldName}" to "${result.template.name}"`,
                ...planDetails.testimonial,
              ],
            },
          })

          return
        }
      }

      // If API call failed or we don't have a subscription ID, fall back to UI-only update
      dispatch({
        type: "UPDATE_TEMPLATE",
        payload: { id, name },
      })

      // Add to testimonial
      dispatch({
        type: "SET_PLAN_DETAILS",
        payload: {
          ...planDetails,
          testimonial: [
            `Renamed template "${oldName}" to "${name}"`,
            ...planDetails.testimonial,
          ],
        },
      })
    } catch (error) {
      console.error("Failed to update template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Get template usage percentage
   */
  const getTemplateUsagePercentage = () => {
    if (!planDetails.templates) {
      return 0
    }

    return (planDetails.templates.count / planDetails.templates.limit) * 100
  }

  // Function to handle renewal date updates
  const handleRenewalDateUpdate = useCallback(
    (agentId: string, newDate: Date) => {
      // Create a copy of the renewal dates
      const updatedRenewalDates = { ...renewalDates }

      // Check if we need to parse the date
      const dateToSet = newDate instanceof Date ? newDate : new Date(newDate)

      // Ensure it's a valid date
      if (isNaN(dateToSet.getTime())) {
        console.error("Invalid date provided for agent renewal", newDate)
        return
      }

      // Update the specific agent's renewal date
      updatedRenewalDates[agentId] = dateToSet

      // Update state
      setRenewalDates(updatedRenewalDates)
    },
    [renewalDates]
  )

  // Function to switch between plans
  const switchPlan = (planType: "starter" | "basic" | "growth") => {
    setIsLoading(true)
    const newPlan = planObjects[planType]
    dispatch({ type: "SET_PLAN_DETAILS", payload: newPlan })
    setIsCancelled(false)
    setRemainingDays(null)

    // If switching to hourly plan, set up hourly usage
    if (planType === "basic") {
      if ("subscriptionId" in newPlan) {
        loadHourlyData(newPlan.subscriptionId)
      }
    } else {
      setHourlyUsage(null)
    }

    // Initialize renewal dates for the new plan
    const initialRenewalDates: Record<string, Date> = {}
    newPlan.planDetails?.forEach((agent) => {
      if (agent.id && agent.renewalDate) {
        initialRenewalDates[agent.id] = new Date(agent.renewalDate)
      }
    })
    setRenewalDates(initialRenewalDates)

    setIsLoading(false)
  }

  // Return all necessary values and functions
  return {
    planDetails,
    isLoading,
    showReduceDialog,
    setShowReduceDialog,
    agentsToReduce,
    hourlyUsage,
    remainingDays,
    status,
    isCancelled,
    switchPlan,

    // Agent management
    updateAgentsAsync,
    handleReduceConfirm,
    handleUpdatePlan,
    handleAddAgent,
    handleCancelSubscription,
    removeAgent,
    getAgentRecommendations: useCallback(
      (totalNeeded: number) =>
        getAgentRecommendations(planDetails.planDetails || [], totalNeeded),
      [planDetails.planDetails]
    ),
    getUniqueRenewalDates: useCallback(
      () => getUniqueRenewalDates(planDetails.planDetails || []),
      [planDetails.planDetails]
    ),

    // Template management
    addTemplate,
    removeTemplate,
    updateTemplate,
    getTemplateUsagePercentage,

    // Date management
    renewalDates,
    handleRenewalDateUpdate,

    // Additional helper functions
    loadHourlyData,
    loadRemainingDays,

    // New functions
    isPaidPlan,
    shouldShowBilling,
  }
}
