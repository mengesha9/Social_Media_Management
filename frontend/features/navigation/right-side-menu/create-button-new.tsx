"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import React, { useState, useEffect } from "react"
import { Loader2, Zap, Sparkles } from "lucide-react"
import { trackAgentCreated, trackError } from "@/lib/posthog-events"
import { trackTrialBehavior } from "@/lib/posthog-product-events"
import { useBilling } from "@flowglad/react"
import { calculateAgentCreationLimits } from "@/mutations/flowglad/calculateAgentLimits"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { getCurrentPlanServer } from "@/mutations/flowglad/getCurrentPlan"
import { SubscriptionAdjustment } from "@/types/flowglad"
import { getAgentCreationCountServer } from "@/mutations/flowglad/getAgentCreationCount"

export default function CreateButtonNew({
  client,
  userPlan,
}: {
  client: "twitter" | "linkedin" | "reddit"
  userPlan?: string
}) {
  console.log("new create button new")
  // console.log("create button userPlan", userPlan)
  // console.log("create button client", client)
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [isUpdatingSubscription, setIsUpdatingSubscription] = useState<boolean | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "premium" | null>(null)
  const [currentUserPlan, setCurrentUserPlan] = useState<string | null>(null)
  const { currentSubscriptions } = useBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  const disablePopover = filteredSubscriptions.length === 0

  const [agentLimits, setAgentLimits] = useState<{
    totalAgentCreationCredits: number
    totalEngagementOnlyCredits: number
    totalFullAccessCredits: number
  } | null>(null)
  const [agentCreationCount, setAgentCreationCount] = useState<{
    totalAgentsCreated: number
    totalEngagementOnlyCreated: number
    totalFullAccessCreated: number
  } | null>(null)

  const engagementOnlyCreditsExhausted =
    agentCreationCount === null ||
    agentLimits === null ||
    agentCreationCount.totalEngagementOnlyCreated >= agentLimits.totalEngagementOnlyCredits
  const fullAccessCreditsExhausted =
    agentCreationCount === null ||
    agentLimits === null ||
    agentCreationCount.totalFullAccessCreated >= agentLimits.totalFullAccessCredits

  useEffect(() => {
    async function fetchLimits() {
      const limits = await calculateAgentCreationLimits()
      console.log("agent limits", limits)
      setAgentLimits(limits)
    }
    fetchLimits()
    async function fetchCurrentPlan() {
      const { data: currentPlan, error: currentPlanError } = await getCurrentPlanServer()
      if (currentPlanError) {
        console.error("error fetching current plan", currentPlanError)
        return
      }
      console.log("currentuser plan", currentPlan)
      setCurrentUserPlan(currentPlan)
    }
    fetchCurrentPlan()
    async function fetchAgentCreationCount() {
      const { data: agentCreationCount, error: agentCreationCountError } =
        await getAgentCreationCountServer()
      if (agentCreationCountError) {
        console.error("error fetching agent creation count", agentCreationCountError)
        return
      }
      setAgentCreationCount(agentCreationCount)
    }
    fetchAgentCreationCount()
  }, [])

  // check subscription status for the agent type selected
  // if there is a trial product for the

  // TODO: check if user has agency plan, if so, d alternative logic
  const handleChoice = async (plan: "standard" | "premium") => {
    // Check if user needs to checkout first (free plan or no plan)
    if (filteredSubscriptions.length === 0) {
      trackTrialBehavior("trial_limit_reached", {
        client,
        from: "build_dropdown",
      })
      // Store the intended agent type in sessionStorage for redirect after checkout
      sessionStorage.setItem("pendingAgentType", client)
      router.push("/dashboard/agents/checkout-new")
      return
    }

    setIsLoading(true)
    try {
      console.log("about to create agent in create-button-new")
      const { data, error } = await createNewAgent(client)
      if (error || !data) {
        trackError("agent_creation_failed", error?.message || "Failed to create agent", {
          client,
        })
        toast({
          title: "Error",
          description: "Failed to create agent",
          variant: "destructive",
        })
        return
      }
      // Track successful agent creation
      console.log("agent created in create-button-new", data.id)
      trackAgentCreated(data.id, `New ${client} Agent`)

      // Update Flowglad subscription with the selected plan metadata with platform, agent id
      if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
        console.log("about to update flowglad sub metadata in create-button-new")
        if (filteredSubscriptions && data && !error) {
          let usingSlot = 0 // agency plans have 3 slots total
          const subscriptionToUpdate = filteredSubscriptions
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .find((subscription) => {
              if (
                subscription.metadata?.plan !== plan &&
                subscription.metadata?.plan !== "agency"
              ) {
                console.log("[create button new] subscription plan mismatch")
                return false
              }
              if (
                subscription.subscriptionItems?.some(
                  (item) =>
                    !item.expiredAt &&
                    (!item.metadata || !item.metadata?.agentId || item.metadata?.deleted === true),
                )
              ) {
                console.log("[create button new] using slot 0")
                usingSlot = 0
                return true
              } else if (
                subscription.metadata?.plan === "agency" &&
                subscription.subscriptionItems?.some(
                  (item) =>
                    !item.expiredAt &&
                    (!item.metadata?.agentId1 || item.metadata?.deleted1 === true),
                )
              ) {
                console.log("[create button new] using slot 1")
                usingSlot = 1
                return true
              } else if (
                subscription.metadata?.plan === "agency" &&
                subscription.subscriptionItems?.some(
                  (item) =>
                    !item.expiredAt &&
                    (!item.metadata?.agentId2 || item.metadata?.deleted2 === true),
                )
              ) {
                console.log("[create button new] using slot 2")
                usingSlot = 2
                return true
              }
            })
          const subscriptionItem = subscriptionToUpdate?.subscriptionItems?.find(
            (item) =>
              !item.expiredAt &&
              (!item.metadata ||
                !item.metadata?.agentId ||
                item.metadata?.deleted === true ||
                !item.metadata?.agentId1 ||
                item.metadata?.deleted1 === true ||
                !item.metadata?.agentId2 ||
                item.metadata?.deleted2 === true),
          )
          console.log("[create button new] filteredSubscriptions", filteredSubscriptions)
          console.log("[create button new] subscriptionToUpdate", subscriptionToUpdate)
          console.log("[create button new] subscriptionItem", subscriptionItem)
          const existingMetadata = subscriptionItem?.metadata || {}
          // Destructure out all deleted fields first
          const { deleted, deleted1, deleted2, ...restMetadata } = existingMetadata
          // get cancelScheduledAt and add to metadata if subscription is set to cancel
          const setToCancel = subscriptionToUpdate?.status === "cancellation_scheduled"
          const cancelScheduledAt =
            subscriptionToUpdate?.cancelScheduledAt ?? subscriptionToUpdate?.currentBillingPeriodEnd
          if (subscriptionToUpdate && subscriptionItem) {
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
                          ...restMetadata,
                          // Keep deleted fields for slots we're NOT using
                          ...(usingSlot !== 0 && deleted !== undefined ? { deleted } : {}),
                          ...(usingSlot !== 1 && deleted1 !== undefined ? { deleted1 } : {}),
                          ...(usingSlot !== 2 && deleted2 !== undefined ? { deleted2 } : {}),
                          // Add new agent data for the slot we ARE using
                          ...(usingSlot === 0 ? { agentId: data.id, platform: client } : {}),
                          ...(usingSlot === 1 ? { agentId1: data.id, platform1: client } : {}),
                          ...(usingSlot === 2 ? { agentId2: data.id, platform2: client } : {}),
                          // make sure cancelScheduledAt exists if subscription is set to cancel
                          ...(setToCancel && cancelScheduledAt && usingSlot === 0
                            ? { cancelScheduledAt: cancelScheduledAt }
                            : {}),
                          ...(setToCancel && cancelScheduledAt && usingSlot === 1
                            ? { cancelScheduledAt1: cancelScheduledAt }
                            : {}),
                          ...(setToCancel && cancelScheduledAt && usingSlot === 2
                            ? { cancelScheduledAt2: cancelScheduledAt }
                            : {}),
                        },
                      }
                    : {}),
                },
              ],
              prorateCurrentBillingPeriod: false,
            }

            setIsUpdatingSubscription(true)
            await adjustSubscriptionMetadata(subscriptionToUpdate.id, adjustment)
            setIsUpdatingSubscription(false)
          }
        }
      }

      setIsOpen(false)
      router.push(`/build-agent/${data.id}/setup`)
    } finally {
      setIsLoading(false)
    }
  }

  if (disablePopover) {
    return (
      <Button
        onClick={() => {
          trackTrialBehavior("trial_limit_reached", {
            client,
            from: "build_dropdown",
          })
          sessionStorage.setItem("pendingAgentType", client)
          router.push("/dashboard/agents/checkout-new")
        }}
        variant="outline"
        className="relative flex h-auto flex-col items-center justify-center gap-3 p-4 text-center transition-shadow hover:shadow-md"
        disabled={isLoading}
      >
        <div className={`flex items-center justify-center ${isLoading ? "opacity-50" : ""}`}>
          {client === "linkedin" ? (
            <LinkedinIcon className="h-20 w-20" />
          ) : client === "reddit" ? (
            <RedditIcon className="h-20 w-20" />
          ) : (
            <TwitterIcon className="h-20 w-20" />
          )}
        </div>
        <span className={`text-sm font-medium ${isLoading ? "opacity-50" : ""}`}>
          {client === "linkedin" ? "LinkedIn" : client === "reddit" ? "Reddit" : "Twitter"}
        </span>
        {isLoading && <Loader2 className="absolute h-12 w-8 animate-spin" />}
      </Button>
    )
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="relative flex h-auto flex-col items-center justify-center gap-3 p-4 text-center transition-shadow hover:shadow-md"
          disabled={isLoading}
        >
          <div className={`flex items-center justify-center ${isLoading ? "opacity-50" : ""}`}>
            {client === "linkedin" ? (
              <LinkedinIcon className="h-20 w-20" />
            ) : client === "reddit" ? (
              <RedditIcon className="h-20 w-20" />
            ) : (
              <TwitterIcon className="h-20 w-20" />
            )}
          </div>
          <span className={`text-sm font-medium ${isLoading ? "opacity-50" : ""}`}>
            {client === "linkedin" ? "LinkedIn" : client === "reddit" ? "Reddit" : "Twitter"}
          </span>
          {isLoading && <Loader2 className="absolute h-12 w-8 animate-spin" />}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80" align="center">
        {!agentLimits ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
          </div>
        ) : isUpdatingSubscription ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
            <div className="text-center">
              <p className="text-sm font-medium">Updating subscription...</p>
              <p className="text-muted-foreground text-xs">Configuring your agent</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <h4 className="text-sm font-medium">Choose Agent Type</h4>
              <p className="text-muted-foreground text-xs">
                Select the plan features for your {client} agent
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                onClick={() => {
                  setSelectedPlan("standard")
                  handleChoice("standard")
                }}
                disabled={isLoading || engagementOnlyCreditsExhausted}
                variant="outline"
                className="flex items-center justify-start gap-2"
              >
                <Zap className="h-4 w-4" />
                <div className="flex flex-col items-start">
                  <span className="text-sm font-medium">
                    Engagement Only ({agentCreationCount?.totalEngagementOnlyCreated} out of{" "}
                    {agentLimits.totalEngagementOnlyCredits} used)
                  </span>
                  <span className="text-muted-foreground text-xs">Likes, replies, comments</span>
                </div>
              </Button>
              <Button
                onClick={() => {
                  setSelectedPlan("premium")
                  handleChoice("premium")
                }}
                disabled={isLoading || fullAccessCreditsExhausted}
                variant="outline"
                className="flex items-center justify-start gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <div className="flex flex-col items-start">
                  <span className="text-sm font-medium">
                    Full Access ({agentCreationCount?.totalFullAccessCreated} out of{" "}
                    {agentLimits.totalFullAccessCredits} used)
                  </span>
                  <span className="text-xs">Posts, quotes, scheduling & more</span>
                </div>
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
