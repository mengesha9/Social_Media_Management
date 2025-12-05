"use client"

import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { trackAgentCreated } from "@/lib/posthog-events"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { SubscriptionAdjustment } from "@/types/flowglad"
import { toast } from "@/utils/toast"
import { type CustomerRetrieveBillingResponse } from "@flowglad/node/resources/customers"
import { useBilling } from "@flowglad/react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

type Subscription = CustomerRetrieveBillingResponse.StandardSubscriptionDetails

export default function PostCheckoutHandler() {
  console.log("PostCheckoutHandler overview")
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
          console.log("[post checkout handler overview] billing reloaded")
          console.log("[post checkout handler overview] currentSubscriptions", currentSubscriptions)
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
      const checkoutSuccess = searchParams.get("checkout")
      const createAgentType = searchParams.get("createAgent")
      const plan = searchParams.get("plan")
      const engagementOnly = plan === "standard"
      const nonce = searchParams.get("nonce")
      console.log("post checkout createAgentType", createAgentType)

      // Check if we're coming from a successful checkout with an agent to create
      if ((trialSuccess === "success" || checkoutSuccess === "success") && createAgentType) {
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
          // look for entry in db with the same nonce and mark checkout_succeeded to true via API
          if (!nonce) {
            console.log("[post checkout handler overview] nonce is missing")
            toast({
              title: "Checkout data missing",
              description: "Please refresh the page and try again.",
              variant: "destructive",
            })
            router.replace("/dashboard/overview")
            return
          }

          let verifyData: {
            status: "missing" | "pending" | "already_completed"
            agentId?: string
          } | null = null

          try {
            const verifyResponse = await fetch("/api/flowglad/checkouts", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                action: "verify",
                nonce,
              }),
            })

            console.log("[post checkout handler overview] verifyResponse", verifyResponse)

            if (!verifyResponse.ok) {
              console.error(
                "[post checkout handler overview] verifyResponse is not ok",
                await verifyResponse.text(),
              )
              throw new Error(await verifyResponse.text())
            }

            verifyData = await verifyResponse.json()
            console.log("[post checkout handler overview] verifyData", verifyData)
          } catch (error) {
            console.error(
              "[post checkout handler overview] Failed to verify checkout record",
              error,
            )
            toast({
              title: "Checkout verification failed",
              description: "Please refresh the page and try again.",
              variant: "destructive",
            })
            router.replace("/dashboard/overview")
            return
          }

          if (verifyData?.status === "missing") {
            console.log("[post checkout handler overview] verifyData.status is missing")
            toast({
              title: "Checkout not found",
              description: "Please start a new checkout.",
              variant: "destructive",
            })
            router.replace("/dashboard/overview")
            return
          }

          if (verifyData?.status === "already_completed" && verifyData.agentId) {
            console.log("[post checkout handler overview] verifyData.status is already_completed")
            router.replace(`/build-agent/${verifyData.agentId}/setup`)
            return
          }

          if (reload) {
            await reload()
            console.log("[post checkout handler overview] billing reloaded in useLayoutEffect")
            console.log(
              "[post checkout handler overview] currentSubscriptions",
              currentSubscriptions,
            )
          } else {
            console.log(
              "[post checkout handler overview] reload is not available inside useLayoutEffect",
            )
          }
          // Wait for subscription data to be available
          if (!currentSubscriptions || currentSubscriptions.length === 0) {
            console.log("[post checkout handler overview] Waiting for subscription data...")
            return
          }
        }

        hasProcessed.current = true
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
          // look for entry in db with the same nonce
          // if agent is created, return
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
        if (
          createAgentType === "twitter" ||
          createAgentType === "linkedin" ||
          createAgentType === "reddit"
        ) {
          // Don't show toast initially to avoid delay
          try {
            // Create the agent
            console.log("about to create agent in post-checkout-handler (overview)")
            const { data, error } = await createNewAgent(
              createAgentType,
              engagementOnly ? "engagement_only" : "full_access",
            )

            if (error || !data) {
              toast({
                title: "Error",
                description:
                  "Failed to create agent. Please try again from the Build new Agent button.",
                variant: "destructive",
              })
              // Remove the query params
              router.replace("/dashboard/overview")
              return
            }
            if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
              // update flowglad_checkouts table with the agent id, set agent_created to true
              // Update metadata with platform, agent id for the most recent purchased sub without agentid,
              console.log(
                "about to update flowglad sub metadata in post-checkout-handler (overview)",
              )

              if (nonce) {
                try {
                  const completeResponse = await fetch("/api/flowglad/checkouts", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      action: "complete",
                      nonce,
                      agentId: data.id,
                    }),
                  })

                  console.log("[post checkout handler overview] completeResponse", completeResponse)
                  if (!completeResponse.ok) {
                    console.error(
                      "[post checkout handler overview] completeResponse is not ok",
                      await completeResponse.text(),
                    )
                    throw new Error(await completeResponse.text())
                  }
                } catch (dbError) {
                  console.error("Failed to flag checkout as completed", dbError)
                  toast({
                    title: "Checkout sync failed",
                    description: "Please contact support if the issue persists.",
                    variant: "destructive",
                  })
                }
              }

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
                  "[post checkout handler overview] currentSubscriptions",
                  currentSubscriptions,
                )
                console.log(
                  "[post checkout handler overview] filteredSubscriptions",
                  filteredSubscriptions,
                )
                console.log(
                  "[post checkout handler overview] subscriptionToUpdate",
                  subscriptionToUpdate,
                )
                console.log("[post checkout handler overview] subscriptionItem", subscriptionItem)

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
            console.log("agent created in post-checkout-handler (overview)", data.id)
            trackAgentCreated(data.id, `New ${createAgentType} Agent`)

            // Small delay to ensure agent is fully created in database
            await new Promise((resolve) => setTimeout(resolve, 500))

            // Use window.location for a full page navigation to avoid chunk loading issues
            // This ensures the page loads properly with all its dependencies
            window.location.href = `/build-agent/${data.id}/setup`
          } catch (error) {
            console.error("Failed to create agent after checkout:", error)
            toast({
              title: "Error",
              description:
                "Failed to create agent. Please try again from the Build new Agent button.",
              variant: "destructive",
            })
            // Remove the query params
            router.replace("/dashboard/overview")
          }
        } else {
          // Invalid agent type, just remove the query params
          router.replace("/dashboard/overview")
        }
      } else if (trialSuccess === "success" || checkoutSuccess === "success") {
        // Successful checkout but no agent to create, show success message
        toast({
          title: "Welcome to Squib!",
          description:
            checkoutSuccess === "success"
              ? "Your subscription is now active. You can create and run agents."
              : "Your trial has been activated. You can now create and run agents.",
        })
        // Remove the query params
        router.replace("/dashboard/overview")
      }
    }

    // Execute immediately
    handlePostCheckout()
  }, [searchParams, router, billingReady, currentSubscriptions])

  // Show loading state while processing
  if (
    (searchParams?.get("trial") === "success" || searchParams?.get("checkout") === "success") &&
    searchParams?.get("createAgent")
  ) {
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
