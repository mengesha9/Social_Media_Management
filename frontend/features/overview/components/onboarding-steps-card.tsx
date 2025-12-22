"use client"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import CreateAgentButton from "@/features/navigation/right-side-menu/create-agent-button"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import {
  ArrowRightIcon,
  CheckIcon,
  HammerIcon,
  KeyIcon,
  LockIcon,
  RocketIcon,
  SparklesIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

interface OnboardingStepsCardProps {
  agent?: AgentInfo<{ withCredentials: true; withIsDraft: true }>
  onStartAgent?: () => void
  emailVerified?: boolean
  compact?: boolean
  agentStatus?: "running" | "stopped" | "starting" | "draft"
  userPlan?: string
  user: UserInfo<{ withAgents: true }>
}

type Step = {
  id: number
  title: string
  description: string
  icon: React.ReactNode
  status: "completed" | "active" | "disabled"
  action: () => void
  href?: string
}

export function OnboardingStepsCard({
  agent,
  onStartAgent,
  emailVerified = true,
  compact = false,
  agentStatus = "draft",
  userPlan,
  user,
}: OnboardingStepsCardProps) {
  const router = useRouter()
  const [buildAgentPopoverOpen, setBuildAgentPopoverOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  // Check generation status and refresh agent data periodically
  useEffect(() => {
    if (!agent) return

    let interval: NodeJS.Timeout | null = null

    const checkStatus = async () => {
      try {
        // If no characterId, check generation status
        if (!agent.characterId) {
          const res = await fetch(`/api/generation/status?agentId=${agent.id}`)
          const data = await res.json()
          if (data.status === "pending" || data.status === "running") {
            setIsGenerating(true)
          } else if (data.status === "completed" || data.status === "refining") {
            // Generation completed, refresh the page to get updated agent data
            router.refresh()
          }
        }
      } catch (error) {
        // Ignore errors
      }
    }

    checkStatus()

    // If in draft mode but has characterId, poll for draft status changes
    if (agent.isDraft && agent.characterId) {
      interval = setInterval(() => {
        router.refresh()
      }, 10000) // Check every 10 seconds
    }

    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [agent, router])

  // Determine step status based on agent state
  const hasCharacterId = Boolean(agent?.characterId)
  const isDraft = agent?.isDraft ?? true
  const hasCredentials = Boolean(agent?.credentials)
  const isDeployed = agentStatus === "running" || agentStatus === "stopped"

  // Build Agent is completed if has characterId OR is currently generating
  const isBuildAgentComplete = hasCharacterId || isGenerating

  // Check if refinement is complete (has characterId and no longer in draft)
  const isRefinementComplete = hasCharacterId && !isDraft

  // Helper function to initiate OAuth redirect for new agents
  const initiateOAuthRedirect = async () => {
    if (!agent || !agent.client) {
      // Fallback to platforms page if no agent or client
      router.push("/dashboard/settings/platforms")
      return
    }

    const returnUrl = window.location.pathname + window.location.search

    try {
      if (agent.client === "twitter") {
        // Call the OAuth initiation endpoint for Twitter
        const response = await fetch("/api/auth/twitter/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ returnUrl }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate Twitter OAuth flow")
        }

        const { authUrl } = await response.json()
        window.location.href = authUrl
        return
      }

      if (agent.client === "reddit") {
        // Call the OAuth initiation endpoint for Reddit
        const response = await fetch("/api/auth/reddit/oauth", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            returnUrl,
            credentialsId: undefined,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to initiate Reddit OAuth flow")
        }

        const { authUrl } = await response.json()
        window.location.href = authUrl
        return
      }

      if (agent.client === "linkedin") {
        // Construct LinkedIn OAuth URL directly
        const clientId = process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID

        if (!clientId) {
          throw new Error("Missing LinkedIn client configuration")
        }

        const appUrl =
          process.env.NEXT_PUBLIC_APP_URL || window.location.origin || "http://localhost:3001"
        const redirectUri = `${appUrl}/api/linkedin/callback`
        const scope =
          "r_organization_social_feed r_organization_social r_organization_followers r_1st_connections_size r_basicprofile r_member_postAnalytics w_organization_social w_member_social_feed w_organization_social_feed w_member_social r_member_profileAnalytics"
        const state = JSON.stringify({ action: "add", agentId: agent.id })

        const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&state=${encodeURIComponent(state)}`

        window.location.href = authUrl
        return
      }

      // Fallback to platforms page for unknown clients
      router.push("/dashboard/settings/platforms")
    } catch (error) {
      console.error("OAuth initiation error:", error)
      toast({
        title: "Error",
        description: "Failed to start authentication flow. Redirecting to platform settings.",
        variant: "destructive",
      })
      // Fallback to platforms page on error
      router.push("/dashboard/settings/platforms")
    }
  }

  const steps: Step[] = [
    {
      id: 1,
      title: "Build Agent",
      description: "Choose X, LinkedIn or Reddit",
      icon: <HammerIcon className="h-5 w-5" />,
      status: isBuildAgentComplete ? "completed" : !agent && !emailVerified ? "disabled" : "active",
      action: () => {
        if (agent) {
          router.push(`/build-agent/${agent.id}/setup`)
        } else {
          // For new users without agents, open the build agent popover
          setBuildAgentPopoverOpen(true)
        }
      },
      href: undefined, // Don't set href when no agent exists to prevent navigation
    },
    {
      id: 2,
      title: "Refine",
      description: "Perfect your agent",
      icon: <SparklesIcon className="h-5 w-5" />,
      status: !hasCharacterId ? "disabled" : isRefinementComplete ? "completed" : "active",
      action: () => {
        if (agent && hasCharacterId) {
          router.push(`/build-agent/${agent.id}/curation`)
        }
      },
      href: agent && hasCharacterId ? `/build-agent/${agent.id}/curation` : undefined,
    },
    {
      id: 3,
      title: "Credentials",
      description: "Connect platform",
      icon: <KeyIcon className="h-5 w-5" />,
      status: !isRefinementComplete ? "disabled" : hasCredentials ? "completed" : "active",
      action: () => {
        // If agent has no credentials (new agent), redirect to OAuth
        if (agent && !hasCredentials && isRefinementComplete) {
          initiateOAuthRedirect()
        } else {
          // Otherwise, go to platforms page
          router.push("/dashboard/settings/platforms")
        }
      },
      href: isRefinementComplete ? "/dashboard/settings/platforms" : undefined,
    },
    {
      id: 4,
      title: "Deploy",
      description: "Start your agent",
      icon: <RocketIcon className="h-5 w-5" />,
      status: !hasCredentials ? "disabled" : isDeployed ? "completed" : "active",
      action: () => {
        if (hasCredentials && onStartAgent) {
          onStartAgent()
        }
      },
    },
  ]

  const currentStepIndex = steps.findIndex((step) => step.status === "active")
  const firstActiveIndex = currentStepIndex === -1 ? steps.length : currentStepIndex
  const progressWidth =
    firstActiveIndex === 0 ? 0 : ((firstActiveIndex - 1) / (steps.length - 1)) * 100

  if (compact) {
    return (
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:flex-row md:gap-3">
        {steps.map((step, index) => (
          <div key={step.id} className="flex-1">
            <div
              className={cn(
                "flex h-full flex-col items-start gap-2 rounded-lg border p-3 transition-all md:gap-3 md:p-4",
                step.status === "completed" && "bg-primary/10 border-primary/30 opacity-60",
                step.status === "active" && "bg-card border-primary shadow-sm",
                step.status === "disabled" && "bg-muted/50 border-muted opacity-60",
                step.status === "active" && "cursor-pointer hover:shadow-md",
              )}
              onClick={
                step.status === "active" && !(step.id === 1 && !agent) ? step.action : undefined
              }
            >
              <div className="flex w-full flex-1 items-center gap-2 md:gap-3">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-medium md:h-10 md:w-10 md:text-sm",
                    step.status === "completed" && "bg-primary/30 text-primary/70",
                    step.status === "active" && "bg-primary/20 text-primary border-primary border",
                    step.status === "disabled" && "bg-muted text-muted-foreground",
                  )}
                >
                  {step.status === "completed" ? (
                    <CheckIcon className="h-4 w-4 md:h-5 md:w-5" />
                  ) : (
                    step.id
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-xs font-medium md:text-sm",
                      step.status === "disabled" && "text-muted-foreground",
                    )}
                  >
                    {step.title}
                  </p>
                  <p
                    className={cn(
                      "text-muted-foreground text-[10px] md:text-xs",
                      step.status === "disabled" && "opacity-60",
                    )}
                  >
                    {step.description}
                  </p>
                </div>
                {step.status === "active" && (
                  <>
                    {step.id === 1 && !agent ? (
                      emailVerified ? (
                        <Popover
                          open={buildAgentPopoverOpen}
                          onOpenChange={setBuildAgentPopoverOpen}
                        >
                          <PopoverTrigger asChild>
                            <Button
                              size="sm"
                              variant="primary"
                              className="h-6 shrink-0 text-[10px] md:h-7 md:text-xs"
                            >
                              Start
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent
                            className="w-80 p-4"
                            onOpenAutoFocus={(e) => {
                              try {
                                const target = e.currentTarget as HTMLElement | null
                                if (!target) {
                                  e.preventDefault()
                                  return
                                }
                                const firstFocusable = target.querySelector(
                                  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
                                )
                                if (!firstFocusable) {
                                  e.preventDefault()
                                }
                              } catch (error) {
                                e.preventDefault()
                              }
                            }}
                          >
                            <div className="space-y-3">
                              <h4 className="text-sm font-medium">Choose your platform</h4>
                              <div className="grid grid-cols-3 gap-3">
                                {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
                                  <>
                                    <CreateAgentButton client="twitter" user={user} />
                                    <CreateAgentButton client="linkedin" user={user} />
                                    <CreateAgentButton client="reddit" user={user} />
                                  </>
                                ) : (
                                  <>
                                    <CreateAgentButton client="twitter" user={user} />
                                    <CreateAgentButton client="linkedin" user={user} />
                                    <CreateAgentButton client="reddit" user={user} />
                                  </>
                                )}
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      ) : (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6 shrink-0 text-[10px] md:h-7 md:text-xs"
                              disabled
                            >
                              Start
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Please verify your email to build an agent</p>
                          </TooltipContent>
                        </Tooltip>
                      )
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        className="h-6 shrink-0 text-[10px] md:h-7 md:text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          step.action()
                        }}
                      >
                        {step.id === 4 ? "Deploy" : "Start"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="bg-card rounded-lg border p-4 sm:p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold">Get Started with Your Agent</h3>
        <p className="text-muted-foreground mt-1 text-sm">
          Complete these steps to get your agent up and running
        </p>
      </div>

      <div className="relative">
        {/* Steps */}
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {steps.map((step) => {
            const isClickable = step.status === "active" && (step.href || step.action)

            return (
              <div key={step.id} className="flex flex-col items-center">
                {/* Step box */}
                <div
                  className={cn(
                    "relative w-full rounded-lg border-2 p-4 transition-all duration-300",
                    step.status === "completed" && "bg-primary/10 border-primary/30 opacity-60",
                    step.status === "active" && "bg-card border-primary shadow-lg",
                    step.status === "disabled" && "bg-muted/50 border-muted opacity-60",
                    isClickable && !(step.id === 1 && !agent) && "cursor-pointer hover:shadow-md",
                  )}
                  onClick={isClickable && !(step.id === 1 && !agent) ? step.action : undefined}
                >
                  {/* Step indicator */}
                  <div className="mb-3 flex items-center justify-between">
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full transition-all",
                        step.status === "completed" && "bg-primary/30 text-primary/70",
                        step.status === "active" &&
                          "bg-primary/20 text-primary border-primary border-2",
                        step.status === "disabled" && "bg-muted text-muted-foreground",
                      )}
                    >
                      {step.status === "completed" ? (
                        <CheckIcon className="h-5 w-5" />
                      ) : step.status === "disabled" ? (
                        <LockIcon className="h-4 w-4" />
                      ) : (
                        <span className="text-sm font-bold">{step.id}</span>
                      )}
                    </div>
                    {step.icon}
                  </div>

                  {/* Step content */}
                  <h4
                    className={cn(
                      "mb-1 text-sm font-semibold",
                      step.status === "disabled" && "text-muted-foreground",
                    )}
                  >
                    {step.title}
                  </h4>
                  <p
                    className={cn(
                      "text-muted-foreground mb-3 text-xs",
                      step.status === "disabled" && "opacity-80",
                    )}
                  >
                    {step.description}
                  </p>

                  {/* Action button */}
                  {isClickable && (
                    <>
                      {/* Special handling for Build Agent step when no agent exists */}
                      {step.id === 1 && !agent ? (
                        emailVerified ? (
                          <Popover
                            open={buildAgentPopoverOpen}
                            onOpenChange={setBuildAgentPopoverOpen}
                          >
                            <PopoverTrigger asChild>
                              <Button
                                size="sm"
                                variant={step.status === "active" ? "primary" : "outline"}
                                className="h-7 w-full text-xs"
                                onClick={(e) => {
                                  e.stopPropagation()
                                }}
                              >
                                Start
                                <ArrowRightIcon className="ml-1 h-3 w-3" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-4">
                              <div className="space-y-3">
                                <h4 className="text-sm font-medium">Choose your platform</h4>
                                <div className="grid grid-cols-3 gap-3">
                                  <CreateAgentButton client="twitter" user={user} />
                                  <CreateAgentButton client="linkedin" user={user} />
                                  <CreateAgentButton client="reddit" user={user} />
                                </div>
                              </div>
                            </PopoverContent>
                          </Popover>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 w-full text-xs"
                                disabled
                              >
                                Start
                                <ArrowRightIcon className="ml-1 h-3 w-3" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Please verify your email to build an agent</p>
                            </TooltipContent>
                          </Tooltip>
                        )
                      ) : (
                        <Button
                          size="sm"
                          variant={step.status === "active" ? "primary" : "outline"}
                          className="h-7 w-full text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            step.action()
                          }}
                        >
                          {step.id === 4 ? "Deploy" : "Start"}
                          <ArrowRightIcon className="ml-1 h-3 w-3" />
                        </Button>
                      )}
                    </>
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
