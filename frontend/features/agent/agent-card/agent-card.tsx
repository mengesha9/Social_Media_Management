"use client"

import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import {
  AlertCircle,
  ChartBarIcon,
  EditIcon,
  EllipsisVerticalIcon,
  LinkIcon,
  Loader2,
  TrashIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import StartStopButton from "../start-stop-button"
import AgentCardSkeleton from "./agent-card-skeleton"
import { DeleteAgentModal } from "./delete-agent-modal"
import RelinkCredentialsDialog from "./relink-credentials-dialog"
import StatusBadge from "./status-badge"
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

export default function AgencyBucketPopover({
  agent,
  user,
  inBucket = false,
}: {
  inBucket?: boolean
  agent: AgentInfo<{ withCredentials: true; withIsDraft: true }>
  user: UserInfo<{ withCredentials: true }>
}) {
  const { agentStatus, handleStartAgent, handleStopAgent, user: statusUser } = useAgentStatus()
  const router = useRouter()
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [isRelinkingCredentialsOpen, setIsRelinkingCredentialsOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const status: "starting" | "running" | "stopped" =
    agentStatus?.find((agentStatus) => agentStatus.id === agent.id)?.status || "starting"

  const currentUser = statusUser || user
  const userRole = currentUser.agencyRole?.role
  const isAgencyAgent = !!agent.agencyBucketId
  const agentWithBucket = agent as typeof agent & {
    agencyBucket?: { users?: Array<{ userId: string }> }
  }
  const hasBucketUsersData = !!agentWithBucket.agencyBucket?.users
  const isUserInBucket = hasBucketUsersData
    ? (agentWithBucket.agencyBucket?.users?.some((u) => u.userId === currentUser.id) ?? false)
    : undefined

  let hasAgencyPermission = true

  if ("isClientAccess" in agent && agent.isClientAccess) {
    hasAgencyPermission = false
  } else if (isAgencyAgent) {
    if (!userRole) {
      hasAgencyPermission = false
    } else if (userRole === "viewer") {
      hasAgencyPermission = false
    } else if (
      userRole !== "owner" &&
      userRole !== "admin" &&
      hasBucketUsersData &&
      isUserInBucket === false
    ) {
      hasAgencyPermission = false
    }
  }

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

      toast({
        title: "Agent deleted",
        description: "Agent deleted successfully",
      })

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
        className={`bg-background-elevated flex h-full flex-col rounded-md border p-3.5 xl:p-4 ${agent.isDraft ? "background-muted-less border-dashed grayscale-50" : ""} ${inBucket ? "p-1.5 xl:p-2" : "border-3 p-3.5 xl:p-4"}`}
      >
        <div
          className={cn(
            "flex flex-1 flex-row items-start justify-between gap-3",
            inBucket ? "gap-1.5 xl:gap-2" : "gap-3",
          )}
        >
          <div
            className={cn("flex min-w-0 flex-1 flex-col", inBucket ? "gap-1" : "gap-1.5 xl:gap-2")}
          >
            <div className="bg-background dark:bg-background-secondary flex w-fit items-center justify-center rounded-md border p-1.5 xl:p-2">
              {agent.client === "twitter" && (
                <TwitterIcon
                  className={cn(
                    "animate-fade-in text-foreground dark:text-muted-foreground",
                    inBucket ? "size-5" : "size-5.5 xl:size-7",
                  )}
                />
              )}
              {agent.client === "linkedin" && (
                <LinkedInIcon
                  className={cn(
                    "animate-fade-in text-foreground dark:text-muted-foreground",
                    inBucket ? "size-5" : "size-5.5 xl:size-7",
                  )}
                />
              )}
              {(agent.client as string) === "reddit" && (
                <RedditIcon
                  className={cn(
                    "animate-fade-in text-foreground dark:text-muted-foreground",
                    inBucket ? "size-5" : "size-5.5 xl:size-7",
                  )}
                />
              )}
            </div>
            <div
              className={cn(
                "flex min-w-0 flex-col items-start",
                inBucket ? "gap-1" : "gap-1.5 xl:gap-2",
              )}
            >
              <h3
                className={cn(
                  "animate-fade-in font-display line-clamp-2 w-full font-medium",
                  inBucket ? "text-base xl:text-lg" : "text-xl xl:text-2xl",
                )}
                title={agent.name}
              >
                {agent.name}
              </h3>
              <div className={cn("flex items-center gap-2", inBucket ? "gap-1" : "gap-2")}>
                {!inBucket && (
                  <Badge className="bg-primary-background text-primary-foreground gap-1 border-transparent text-xs">
                    {agent.type === "engagement_only" ? "Starter Agent" : "Full Access Agent"}
                  </Badge>
                )}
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
              <StartStopButton
                agent={agent}
                dropdownButtons={true}
                availableCredentials={user.credentials}
              />
              {!agent.credentials && !agent.isDraft && (
                <>
                  <DropdownMenuItem asChild>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsRelinkingCredentialsOpen(true)
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-6"
                    >
                      Link Credentials
                      <LinkIcon className="h-4 w-4" />
                    </button>
                  </DropdownMenuItem>
                </>
              )}
              {hasAgencyPermission && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteModalOpen(true)
                      }}
                      disabled={status === "starting"}
                      className="hover:bg-destructive-background! group text-destructive flex w-full cursor-pointer items-center justify-between gap-6 rounded px-1.5 py-1 text-sm font-medium transition-colors duration-75 disabled:pointer-events-none disabled:cursor-default disabled:opacity-50"
                    >
                      Delete agent
                      {status === "starting" ? (
                        <Loader2 className="text-destructive h-4 w-4 animate-spin" />
                      ) : (
                        <TrashIcon className="text-destructive h-4 w-4" />
                      )}
                    </button>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div
          className={`mt-auto grid grid-cols-1 gap-2 ${inBucket ? "pt-4" : "pt-8"} ${agent.isDraft ? "" : "xl:grid-cols-2"}`}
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
                Manage {!inBucket && <ChartBarIcon className="h-4 w-4" />}
              </Link>
              <StartStopButton agent={agent} availableCredentials={user.credentials} />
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
      {!agent.credentials && !agent.isDraft && (
        <RelinkCredentialsDialog
          isOpen={isRelinkingCredentialsOpen}
          setIsOpen={setIsRelinkingCredentialsOpen}
          agent={agent}
          user={user}
        />
      )}
    </>
  )
}
