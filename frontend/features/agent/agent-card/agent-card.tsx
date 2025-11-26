"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import {
  ChartBarIcon,
  EllipsisVerticalIcon,
  Loader2,
  TrashIcon,
  EditIcon,
  LinkIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import StatusBadge from "./status-badge"
import { DeleteAgentModal } from "./delete-agent-modal"
import StartStopButton from "../start-stop-button"
import { AgentStatus, useAgentStatus } from "@/context/agent-status/agent-status-provider"
import AgentCardSkeleton from "./agent-card-skeleton"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import RelinkCredentialsDialog from "./relink-credentials-dialog"
import { AlertCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"
import { useBilling } from "@flowglad/react"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { SubscriptionAdjustment } from "@/types/flowglad"
// Helper function to determine which onboarding step to resume from
const getResumeStep = async (agent: AgentInfo<{ withCredentials: true; withIsDraft: true }>) => {
  // If agent has a character, they can go to curation
  if (agent.characterId) {
    return "curation"
  }

  // Check if there's an onboarding record for this agent
  try {
    const response = await fetch(`/api/generation/status?agentId=${agent.id}`)
    if (response.ok) {
      const data = await response.json()

      // If character generation is pending or in progress, go to progress page
      if (data.status === "pending" || data.status === "running") {
        return "progress"
      }

      // If generation completed or refining, go to curation
      if (data.status === "completed" || data.status === "refining") {
        return "curation"
      }

      // If generation failed, go back to setup
      if (data.status === "failed") {
        return "setup"
      }
    }
  } catch (error) {
    // No onboarding status found, defaulting to setup
  }

  // Default: start from setup
  return "setup"
}

export default function AgentCard({
  agent,
  user,
}: {
  agent: AgentInfo<{ withCredentials: true; withIsDraft: true }>
  user: UserInfo<{ withCredentials: true }>
}) {
  const { agentStatus, handleStartAgent, handleStopAgent } = useAgentStatus()
  const router = useRouter()
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const { catalog, currentSubscriptions } = useBilling()
  const subscription = currentSubscriptions?.find((subscription) =>
    subscription.subscriptionItems?.some(
      (item) =>
        !item.expiredAt &&
        (item.metadata?.agentId === agent.id ||
          item.metadata?.agentId1 === agent.id ||
          item.metadata?.agentId2 === agent.id),
    ),
  )
  const priceId = subscription?.priceId
  const product = catalog?.products?.find((product) => product.defaultPrice.id === priceId)

  const isAgentLimited =
    product?.features.some(
      (feature) =>
        feature.type === "usage_credit_grant" &&
        feature.slug?.toLowerCase().includes("engagement_only"),
    ) ?? false

  const status: "starting" | "running" | "stopped" =
    agentStatus?.find((agentStatus) => agentStatus.id === agent.id)?.status || "starting"

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      const result = await deleteAgent(agent.id)
      if (result.error) {
        toast({
          title: "Error deleting agent",
          description: result.error,
          variant: "destructive",
        })
        return
      }
      if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
        // Update Flowglad subscription metadata
        console.log("about to update flowglad sub metadata in agent-card")
        let usingSlot = 0 // agency plans have 3 slots total
        const subscriptionToUpdate = currentSubscriptions?.find((subscription) => {
          if (
            subscription.subscriptionItems?.some(
              (item) => !item.expiredAt && item.metadata?.agentId === agent.id,
            )
          ) {
            console.log("[agent card delete] using slot 0")
            usingSlot = 0
            return true
          } else if (
            subscription.subscriptionItems?.some(
              (item) => !item.expiredAt && item.metadata?.agentId1 === agent.id,
            )
          ) {
            console.log("[agent card delete] using slot 1")
            usingSlot = 1
            return true
          } else if (
            subscription.subscriptionItems?.some(
              (item) => !item.expiredAt && item.metadata?.agentId2 === agent.id,
            )
          ) {
            console.log("[agent card delete] using slot 2")
            usingSlot = 2
            return true
          }
          return false
        })
        console.log("[agent card delete] currentSubscriptions", currentSubscriptions)
        console.log("[agent card delete] subscriptionToUpdate", subscriptionToUpdate)
        if (!subscriptionToUpdate) {
          toast({
            title: "Agent deleted",
            description: "Agent deleted successfully (Flowglad subscription not found)",
          })
          return
        }
        const subscriptionItem = subscriptionToUpdate?.subscriptionItems?.find(
          (item) =>
            !item.expiredAt &&
            (item.metadata?.agentId === agent.id ||
              item.metadata?.agentId1 === agent.id ||
              item.metadata?.agentId2 === agent.id),
        )
        console.log("[agent card delete] subscriptionItem", subscriptionItem)
        if (!subscriptionItem) {
          toast({
            title: "Agent deleted",
            description: "Agent deleted successfully (Flowglad subscription item not found)",
          })
          return
        }
        const adjustment: SubscriptionAdjustment = {
          timing: "immediately",
          newSubscriptionItems: subscriptionToUpdate
            ? [
                {
                  subscriptionId: subscriptionToUpdate.id,
                  priceId: subscriptionItem?.priceId ?? "",
                  quantity: subscriptionItem?.quantity ?? 1,
                  unitPrice: subscriptionItem?.unitPrice ?? 0,
                  addedDate: subscriptionItem?.addedDate ?? Date.now(),
                  type: "static",
                  name: subscriptionItem?.name ?? "",
                  metadata: {
                    ...(subscriptionItem?.metadata ?? {}),
                    ...(usingSlot === 0 ? { deleted: true } : {}),
                    ...(usingSlot === 1 ? { deleted1: true } : {}),
                    ...(usingSlot === 2 ? { deleted2: true } : {}),
                  },
                },
              ]
            : [],
          prorateCurrentBillingPeriod: false,
        }
        console.log("delete adjustment", adjustment)
        if (subscriptionToUpdate) {
          await adjustSubscriptionMetadata(subscriptionToUpdate.id, adjustment)
        }
      } else {
        toast({
          title: "Agent deleted",
          description: "Agent deleted successfully",
        })
      }
      setDeleteModalOpen(false)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleResumeBuild = async () => {
    const step = await getResumeStep(agent)

    if (step === "setup") {
      router.push(`/build-agent/${agent.id}/setup`)
    } else if (step === "curation") {
      router.push(`/build-agent/${agent.id}/curation`)
    } else if (step === "progress") {
      router.push(`/build-agent/${agent.id}/curation`)
    }
  }

  if (!agentStatus) {
    return <AgentCardSkeleton />
  }

  return (
    <>
      <div
        className={`bg-background-elevated flex h-full flex-col rounded-md border p-3.5 xl:p-4 ${agent.isDraft ? "background-muted-less border-3 border-dashed grayscale-50" : ""}`}
      >
        <div className="flex flex-1 flex-row items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 xl:gap-2">
            <div className="bg-background dark:bg-background-secondary flex w-fit items-center justify-center rounded-md border p-1.5 xl:p-2">
              {agent.client === "twitter" && (
                <TwitterIcon className="animate-fade-in text-foreground dark:text-muted-foreground h-5.5 w-5.5 xl:h-7 xl:w-7" />
              )}
              {agent.client === "linkedin" && (
                <LinkedInIcon className="animate-fade-in text-foreground dark:text-muted-foreground h-5.5 w-5.5 xl:h-7 xl:w-7" />
              )}
              {(agent.client as string) === "reddit" && (
                <RedditIcon className="animate-fade-in text-foreground dark:text-muted-foreground h-5.5 w-5.5 xl:h-7 xl:w-7" />
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-1.5 xl:gap-2">
              <h3
                className="animate-fade-in line-clamp-2 w-full text-xl font-medium xl:text-2xl"
                title={agent.name}
              >
                {agent.name}
              </h3>
              <div className="flex items-center gap-2">
                <>
                  <Badge className="gap-1 text-xs">
                    {isAgentLimited ? "Engagement only" : "Full access"}
                  </Badge>
                </>
                {agent.isDraft ? (
                  <span className="text-foreground bg-primary-background/30 border-primary-border/30 flex items-center gap-1 rounded-sm border px-1.25 py-0.5 text-xs md:rounded-md xl:px-1.75 xl:py-0.75">
                    Draft
                  </span>
                ) : (
                  <>
                    <StatusBadge status={status} />
                    {!agent.credentials && (
                      <Badge variant="destructive" className="gap-1 text-xs">
                        <AlertCircle className="h-3 w-3" />
                        No Credentials
                      </Badge>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <EllipsisVerticalIcon className="text-muted-foreground h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
              <FunctionalDropdownStartStopButtons
                statusLoading={status === "starting"}
                isRunning={status === "running"}
                handleStartAgent={() => handleStartAgent(agent.id)}
                handleStopAgent={() => handleStopAgent(agent.id)}
                isDraft={agent.isDraft}
              />
              {!agent.credentials && !agent.isDraft && (
                <>
                  <DropdownMenuItem asChild>
                    <RelinkCredentialsDialog agent={agent} user={user}>
                      <button className="flex w-full items-center justify-between gap-6 px-1.5 py-1 text-sm font-medium">
                        Link Credentials
                        <LinkIcon className="h-4 w-4" />
                      </button>
                    </RelinkCredentialsDialog>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteModalOpen(true)
                  }}
                  disabled={status === "starting"}
                  className="hover:!bg-destructive-background group text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm font-medium transition-colors duration-75 disabled:pointer-events-none disabled:cursor-default disabled:opacity-50"
                >
                  Delete agent
                  {status === "starting" ? (
                    <Loader2 className="text-destructive h-4 w-4 animate-spin" />
                  ) : (
                    <TrashIcon className="text-destructive h-4 w-4" />
                  )}
                </button>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div
          className={`mt-auto grid grid-cols-1 gap-2 pt-8 ${agent.isDraft ? "" : "xl:grid-cols-2"}`}
        >
          {agent.isDraft ? (
            <Button
              variant="outline"
              onClick={handleResumeBuild}
              className="bg-primary-background hover:bg-muted"
            >
              Resume Building <EditIcon className="h-4 w-4" />
            </Button>
          ) : (
            <>
              <Link
                className={buttonVariants({ variant: "outline" })}
                href={`/dashboard/agents/${agent.id}/analytics`}
              >
                Manage <ChartBarIcon className="h-4 w-4" />
              </Link>
              <StartStopButton agent={agent} />
            </>
          )}
        </div>
      </div>

      <DeleteAgentModal
        agentName={agent.name}
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        onConfirm={handleDelete}
        isDeleting={isDeleting}
      />
    </>
  )
}

const FunctionalDropdownStartStopButtons = ({
  statusLoading,
  isRunning,
  handleStartAgent,
  handleStopAgent,
  isDraft,
}: {
  statusLoading: boolean
  isRunning: boolean
  handleStartAgent: () => void
  handleStopAgent: () => void
  isDraft: boolean
}) => {
  const router = useRouter()

  if (statusLoading) {
    return (
      <DropdownMenuItem asChild>
        <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
          Agent loading
          <Loader2 className="h-4 w-4 animate-spin" />
        </span>
      </DropdownMenuItem>
    )
  } else if (isDraft) {
    return (
      <DropdownMenuItem asChild>
        <span className="!text-muted-foreground pointer-events-none flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm opacity-50 transition-colors duration-75">
          Draft agent
        </span>
      </DropdownMenuItem>
    )
  } else if (isRunning) {
    return (
      <DropdownMenuItem asChild>
        <span
          onClick={handleStopAgent}
          className="!text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
        >
          Stop agent
          <StopIcon className="!text-destructive h-4 w-4" />
        </span>
      </DropdownMenuItem>
    )
  } else {
    return (
      <DropdownMenuItem asChild>
        <span
          onClick={handleStartAgent}
          className="!text-success flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm transition-colors duration-75"
        >
          Start agent <PlayIcon className="!text-success h-4 w-4" />
        </span>
      </DropdownMenuItem>
    )
  }
}
