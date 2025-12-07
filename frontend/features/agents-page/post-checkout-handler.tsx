"use client"

import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { trackAgentCreated } from "@/lib/posthog-events"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { Subscription, SubscriptionAdjustment } from "@/types/flowglad"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

export default function PostCheckoutHandler() {
  console.log("PostCheckoutHandler agents-page")
  const searchParams = useSearchParams()
  const router = useRouter()

  const { currentSubscriptions, reload } = useBilling()
  const [billingReady, setBillingReady] = useState(false)

  // Prevent reprocessing of agent creation
  const hasProcessed = useRef(false)

  // Ensure Flowglad billing is refreshed on mount before any logic runs
  useEffect(() => {
    let mounted = true
    const init = async () => {
      try {
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" && reload) {
          await reload()
          console.log("[post checkout handler agents-page] billing reloaded")
          console.log(
            "[post checkout handler agents-page] currentSubscriptions",
            currentSubscriptions,
          )
        }
      } finally {
        if (mounted) setBillingReady(true)
      }
    }
    void init()
    return () => {
      mounted = false
    }
  }, [reload])

  // Use useLayoutEffect for faster execution before paint
  useLayoutEffect(() => {
    if (hasProcessed.current) {
      console.log("Skipping duplicate effect run")
      return
    }
    if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" && !billingReady) return
    const handlePostCheckout = async () => {
      if (!searchParams) return

      const trialSuccess = searchParams.get("trial")
      const upgradeSuccess = searchParams.get("upgrade_success")
      const createAgentType = searchParams.get("createAgent")
      const plan = searchParams.get("plan")
      const engagementOnly = plan === "standard"

      // Check if we're coming from a successful checkout with an agent to create
      if (trialSuccess === "success" && createAgentType) {
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
          if (reload) {
            await reload()
            console.log("[post checkout handler agents-page] billing reloaded in useLayoutEffect")
            console.log(
              "[post checkout handler agents-page] currentSubscriptions",
              currentSubscriptions,
            )
          } else {
            console.log(
              "[post checkout handler agents-page] reload is not available inside useLayoutEffect",
            )
          }
          // Wait for subscription data to be available
          if (!currentSubscriptions || currentSubscriptions.length === 0) {
            console.log("[post checkout handler agents-page] Waiting for subscription data...")
            return
          }
        }

        hasProcessed.current = true
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
          if (
            sessionStorage.getItem("checkoutNonce") ===
            sessionStorage.getItem("postCheckoutHandlingNonce")
          ) {
            console.log("Skipping duplicate post checkout handling")
            return
          }
          sessionStorage.setItem(
            "postCheckoutHandlingNonce",
            sessionStorage.getItem("checkoutNonce") ?? "",
          )
        }
        if (createAgentType === "twitter" || createAgentType === "linkedin") {
          // Don't show toast initially to avoid delay
          try {
            // Create the agent
            console.log("about to create agent in post-checkout-handler (agents-page)")
            const { data, error } = await createNewAgent(
              createAgentType,
              engagementOnly ? "engagement_only" : "full_access",
            )

            if (error || !data) {
              toast({
                title: "Error",
                description:
                  "Failed to create agent. Please try again from the Build New Agent button.",
                variant: "destructive",
              })
              // Remove the query params
              router.replace("/dashboard/agents")
              return
            }

            if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
              // Update metadata with platform, agent id for the most recent purchased sub without agentid,
              console.log(
                "about to update flowglad sub metadata in post-checkout-handler (agents-page)",
              )
              const filteredSubscriptions: Subscription[] =
                (currentSubscriptions?.filter(
                  (subscription) => !subscription.isFreePlan && subscription.renews === true,
                ) as Subscription[]) || []
              if (filteredSubscriptions && data && !error) {
                const subscriptionToUpdate = filteredSubscriptions
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .find(
                    (subscription) =>
                      subscription.metadata?.plan === plan &&
                      subscription.subscriptionItems?.some(
                        (item) =>
                          !item.expiredAt &&
                          (!item.metadata ||
                            !item.metadata?.agentId ||
                            item.metadata?.deleted === true),
                      ),
                  )

                const subscriptionItem = subscriptionToUpdate?.subscriptionItems?.find(
                  (item) =>
                    !item.expiredAt &&
                    (!item.metadata || !item.metadata?.agentId || item.metadata?.deleted === true),
                )
                console.log(
                  "[post checkout handler agents-page] currentSubscriptions",
                  currentSubscriptions,
                )
                console.log(
                  "[post checkout handler agents-page] filteredSubscriptions",
                  filteredSubscriptions,
                )
                console.log(
                  "[post checkout handler agents-page] subscriptionToUpdate",
                  subscriptionToUpdate,
                )
                console.log(
                  "[post checkout handler agents-page] subscriptionItem",
                  subscriptionItem,
                )
                if (
                  subscriptionToUpdate &&
                  subscriptionItem &&
                  process.env.NEXT_PUBLIC_FLOWGLAD_API_URL
                ) {
                  const adjustment: SubscriptionAdjustment = {
                    timing: "immediately",
                    newSubscriptionItems: [
                      {
                        subscriptionId: subscriptionItem?.subscriptionId ?? subscriptionToUpdate.id,
                        priceId: subscriptionItem?.priceId ?? "",
                        quantity: subscriptionItem?.quantity ?? 1,
                        unitPrice: subscriptionItem?.unitPrice ?? 0,
                        addedDate: subscriptionItem?.addedDate ?? Date.now(),
                        type: "static" as const,
                        name: subscriptionItem?.name ?? "",
                        ...(data.id
                          ? {
                              metadata: {
                                agentId: data.id,
                                platform: createAgentType,
                              },
                            }
                          : {}),
                      },
                    ],
                    prorateCurrentBillingPeriod: false,
                  }

                  await adjustSubscriptionMetadata(subscriptionToUpdate.id, adjustment)
                }
              }
            }

            // Track successful agent creation
            console.log("agent created in post-checkout-handler (agents-page)", data.id)
            trackAgentCreated(data.id, `New ${createAgentType} Agent`)

            // Navigate to the agent setup page immediately
            router.push(`/build-agent/${data.id}/setup`)
          } catch (error) {
            console.error("Failed to create agent after checkout:", error)
            toast({
              title: "Error",
              description:
                "Failed to create agent. Please try again from the Build new Agent button.",
              variant: "destructive",
            })
            // Remove the query params
            router.replace("/dashboard/agents")
          }
        } else {
          // Invalid agent type, just remove the query params
          router.replace("/dashboard/agents")
        }
      } else if (trialSuccess === "success") {
        // Successful checkout but no agent to create, show success message
        toast({
          title: "Welcome to Squib!",
          description: "Your trial has been activated. You can now create and run agents.",
        })
        // Remove the query params
        router.replace("/dashboard/agents")
      } else if (upgradeSuccess === "true") {
        // Regular upgrade without additional agent
        toast({
          title: "Upgrade Complete!",
          description: "Your plan has been successfully upgraded.",
        })
        // Remove the query params
        router.replace("/dashboard/agents")
      }
    }

    // Execute immediately
    handlePostCheckout()
  }, [searchParams, router, billingReady, currentSubscriptions])

  // Show loading state while processing
  if (searchParams?.get("trial") === "success" && searchParams?.get("createAgent")) {
    return (
      <div className="bg-background/80 fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm">
        <div className="flex flex-col items-center gap-4">
          <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
          <p className="text-muted-foreground text-sm">Creating your agent...</p>
        </div>
      </div>
    )
  }

  return null
}
