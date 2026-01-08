"use client"

import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { UserBuckets } from "@/fetches/user/getUserBuckets"
import { trpc } from "@/lib/trpc/react"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { UserInfo } from "@/types/user"
import {
  Building2Icon,
  Check,
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  Loader2,
  PencilIcon,
  Plus,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"

interface BucketProfileCardProps {
  bucket: UserBuckets[number]
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
  user?: UserInfo<{ withAgencyRole: true }>
}

const ALL_PLATFORMS: Array<"reddit" | "linkedin" | "twitter"> = ["reddit", "linkedin", "twitter"]

export function BucketProfileCard({
  bucket,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  user,
}: BucketProfileCardProps) {
  const router = useRouter()
  const { agentStatus, user: statusUser } = useAgentStatus()
  const [creatingAgent, setCreatingAgent] = useState<"reddit" | "linkedin" | "twitter" | null>(null)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editNameValue, setEditNameValue] = useState(bucket.name || "Untitled Bucket")

  // Get user from prop first, then fallback to status context
  // Prefer prop user as it's more reliable for agency role
  const currentUser = user || statusUser
  const userRole = currentUser?.agencyRole?.role

  // Only owners and admins can rename buckets
  // If no role found, default to true (for non-agency users or edge cases)
  // This ensures the UI is enabled unless explicitly restricted
  const canRenameBucket = userRole ? userRole === "owner" || userRole === "admin" : true

  const updateBucketNameMutation = trpc.agency.updateBucketName.useMutation({
    onSuccess: () => {
      router.refresh()
      setIsEditingName(false)
      toast.success("Bucket name updated successfully")
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update bucket name")
    },
  })

  const handleStartEdit = () => {
    if (canRenameBucket && !updateBucketNameMutation.isPending) {
      setEditNameValue(bucket.name || "Untitled Bucket")
      setIsEditingName(true)
    }
  }

  const handleCancelEdit = () => {
    setEditNameValue(bucket.name || "Untitled Bucket")
    setIsEditingName(false)
  }

  const handleSaveEdit = async () => {
    const trimmedName = editNameValue.trim()
    if (!trimmedName || trimmedName === (bucket.name || "Untitled Bucket")) {
      handleCancelEdit()
      return
    }

    await updateBucketNameMutation.mutateAsync({
      bucketId: bucket.id,
      name: trimmedName,
    })
  }

  // Update edit value when bucket changes
  useEffect(() => {
    if (!isEditingName) {
      setEditNameValue(bucket.name || "Untitled Bucket")
    }
  }, [bucket.name, bucket.id, isEditingName])

  const hasPlatformAgent = (platform: string) => {
    return bucket.agents?.some((agent) => agent.client === platform) || false
  }

  const getPlatformStatus = (platform: string) => {
    const platformAgents = bucket.agents?.filter((agent) => agent.client === platform) || []

    if (platformAgents.length === 0) {
      return null
    }

    const hasDraftAgent = platformAgents.some((agent) => agent.isDraft === true)
    if (hasDraftAgent) {
      return "Draft"
    }

    for (const agent of platformAgents) {
      let currentStatus: "running" | "stopped" | "starting" = "stopped"

      if (!agentStatus) {
        currentStatus = agent.status === "running" ? "running" : "stopped"
      } else {
        const realTimeStatus = agentStatus.find((status) => status.id === agent.id)
        if (realTimeStatus) {
          currentStatus = realTimeStatus.status === "running" ? "running" : "stopped"
        } else {
          currentStatus = agent.status === "running" ? "running" : "stopped"
        }
      }

      if (currentStatus === "running") {
        return "Running"
      }
    }

    return "Stopped"
  }

  const handleCreateAgent = async (client: "reddit" | "linkedin" | "twitter") => {
    setCreatingAgent(client)
    try {
      const { data, error } = await createNewAgent(client, "agency", bucket.id)
      if (error || !data) {
        toast.error("Failed to create agent")
        return
      }
      router.push(`/build-agent/${data.id}/setup`)
    } catch (error) {
      toast.error("Failed to create agent")
    } finally {
      setCreatingAgent(null)
    }
  }

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "twitter":
        return <TwitterIcon className="h-4 w-4" />
      case "linkedin":
        return <LinkedInIcon className="h-4 w-4" />
      case "reddit":
        return <RedditIcon className="h-4 w-4" />
      default:
        return null
    }
  }

  const getPlatformName = (platform: string) => {
    switch (platform) {
      case "twitter":
        return "X"
      case "linkedin":
        return "LinkedIn"
      case "reddit":
        return "Reddit"
      default:
        return platform
    }
  }

  return (
    <div className="group bg-card relative flex h-full flex-col overflow-hidden rounded-lg border p-3 sm:p-4">
      {/* Tooltip */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="text-muted-foreground hover:text-foreground absolute top-2 left-2 transition-colors sm:top-3 sm:left-3">
            <InfoIcon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent variant="outline" side="bottom" sideOffset={8}>
          Bucket overview and platform status.
          <br />
          Navigate between buckets using the arrows.
        </TooltipContent>
      </Tooltip>

      {/* Navigation arrows - hidden during edit to prevent overflow */}
      {!isEditingName && (
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1 sm:top-3 sm:right-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 sm:h-9 sm:w-9"
            onClick={onPrevious}
            disabled={!hasPrevious}
            aria-label="Previous bucket"
          >
            <ChevronLeftIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 sm:h-9 sm:w-9"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next bucket"
          >
            <ChevronRightIcon className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col">
        {/* Bucket name section */}
        <div className="mt-3 mb-4 flex items-start gap-3 sm:mt-4 sm:mb-6 sm:gap-4">
          {/* Icon with gradient background */}
          <div className="relative flex-shrink-0">
            <div className="from-primary/20 to-primary/5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br sm:h-16 sm:w-16">
              <Building2Icon className="text-primary h-6 w-6 sm:h-8 sm:w-8" />
            </div>
          </div>

          {/* Name */}
          <div className="min-w-0 flex-1 pr-12 sm:pr-16">
            <div className="flex flex-col gap-1">
              <div className="flex min-w-0 items-center gap-2">
                {canRenameBucket && !updateBucketNameMutation.isPending && !isEditingName && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-ml-1 h-7 w-7 flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-100 sm:h-8 sm:w-8"
                    onClick={handleStartEdit}
                    aria-label="Edit bucket name"
                  >
                    <PencilIcon className="text-muted-foreground hover:text-foreground h-4 w-4 sm:h-4 sm:w-4" />
                  </Button>
                )}
                {isEditingName ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={editNameValue}
                      onChange={(e) => setEditNameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSaveEdit()
                        } else if (e.key === "Escape") {
                          handleCancelEdit()
                        }
                      }}
                      className="border-primary focus:border-primary min-w-0 flex-1 border-b-2 bg-transparent text-base font-semibold focus:outline-none sm:text-lg"
                      autoFocus
                      disabled={updateBucketNameMutation.isPending}
                      maxLength={100}
                    />
                    <div className="flex flex-shrink-0 items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 sm:h-7 sm:w-7"
                        onClick={handleSaveEdit}
                        disabled={updateBucketNameMutation.isPending}
                        aria-label="Save"
                      >
                        <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 sm:h-7 sm:w-7"
                        onClick={handleCancelEdit}
                        disabled={updateBucketNameMutation.isPending}
                        aria-label="Cancel"
                      >
                        <X className="text-muted-foreground h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <h3 className="line-clamp-1 min-w-0 flex-1 text-base font-semibold sm:text-lg">
                    {bucket.name || "Untitled Bucket"}
                  </h3>
                )}
              </div>
              <span className="text-muted-foreground ml-0 text-xs sm:ml-9">
                {bucket.agents?.length || 0} agent{(bucket.agents?.length || 0) !== 1 ? "s" : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Platforms grid */}
        <div className="grid flex-1 grid-cols-1 gap-2 sm:gap-3">
          {ALL_PLATFORMS.map((platform) => {
            const hasAgent = hasPlatformAgent(platform)
            const status = getPlatformStatus(platform)
            const isRunning = status === "Running"
            const isStopped = status === "Stopped"
            const isDraft = status === "Draft"
            const isCreating = creatingAgent === platform

            return (
              <div
                key={platform}
                className="bg-muted/30 flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-lg p-1.5 sm:gap-2 sm:p-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
                  <div className="flex-shrink-0">{getPlatformIcon(platform)}</div>
                  <span className="min-w-0 truncate text-xs font-medium sm:text-sm">
                    {getPlatformName(platform)}
                  </span>
                </div>
                <div className="flex-shrink-0">
                  {hasAgent && status ? (
                    <Badge
                      variant={isRunning ? "default" : "secondary"}
                      className={
                        isRunning
                          ? "border-green-500/40 bg-green-500/20 text-green-600 dark:text-green-400"
                          : isStopped
                            ? "border-red-500/40 bg-red-500/20 text-red-600 dark:text-red-400"
                            : isDraft
                              ? "border-primary/40 bg-primary/20 text-primary dark:text-primary"
                              : "border-gray-500/40 bg-gray-500/20 text-gray-600 dark:text-gray-400"
                      }
                    >
                      {status}
                    </Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCreateAgent(platform)}
                      disabled={isCreating || creatingAgent !== null}
                      className="h-6 px-1.5 text-xs whitespace-nowrap sm:h-7 sm:px-2"
                    >
                      {isCreating ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <>
                          <Plus className="h-3 w-3 sm:mr-1" />
                          <span className="hidden sm:inline">Create</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
