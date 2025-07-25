"use client"

import { AgentInfo } from "@/types/agent"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { 
  HammerIcon, 
  SparklesIcon, 
  KeyIcon, 
  RocketIcon,
  CheckIcon,
  LockIcon,
  ArrowRightIcon
} from "lucide-react"
import { useRouter } from "next/navigation"
import { cn } from "@/utils/ui/utils"
import { useState, useEffect } from "react"
import CreateButton from "@/features/navigation/right-side-menu/create-button"

interface OnboardingStepsCardProps {
  agent?: AgentInfo<{ withCredentials: true; withIsDraft: true }>
  onStartAgent?: () => void
  emailVerified?: boolean
  compact?: boolean
  agentStatus?: "running" | "stopped" | "starting" | "draft"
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

export function OnboardingStepsCard({ agent, onStartAgent, emailVerified = true, compact = false, agentStatus = "draft" }: OnboardingStepsCardProps) {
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
  
  const steps: Step[] = [
    {
      id: 1,
      title: "Build Agent",
      description: "Choose X or LinkedIn",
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
      href: undefined // Don't set href when no agent exists to prevent navigation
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
      href: agent && hasCharacterId ? `/build-agent/${agent.id}/curation` : undefined
    },
    {
      id: 3,
      title: "Credentials",
      description: "Connect platform",
      icon: <KeyIcon className="h-5 w-5" />,
      status: !isRefinementComplete ? "disabled" : hasCredentials ? "completed" : "active",
      action: () => router.push("/dashboard/settings/platforms"),
      href: isRefinementComplete ? "/dashboard/settings/platforms" : undefined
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
      }
    }
  ]

  const currentStepIndex = steps.findIndex(step => step.status === "active")
  const firstActiveIndex = currentStepIndex === -1 ? steps.length : currentStepIndex
  const progressWidth = firstActiveIndex === 0 ? 0 : ((firstActiveIndex - 1) / (steps.length - 1)) * 100

  if (compact) {
    return (
      <div className="flex items-center gap-3 w-full">
        {steps.map((step) => (
          <div key={step.id} className="flex items-center gap-3 flex-1">
            <div
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg border transition-all flex-1",
                step.status === "completed" && "bg-primary/10 border-primary/30 opacity-60",
                step.status === "active" && "bg-card border-primary shadow-sm",
                step.status === "disabled" && "bg-muted/50 border-muted opacity-60",
                step.status === "active" && "cursor-pointer hover:shadow-md"
              )}
              onClick={step.status === "active" && !(step.id === 1 && !agent) ? step.action : undefined}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium shrink-0",
                  step.status === "completed" && "bg-primary/30 text-primary/70",
                  step.status === "active" && "bg-primary/20 text-primary border border-primary",
                  step.status === "disabled" && "bg-muted text-muted-foreground"
                )}
              >
                {step.status === "completed" ? (
                  <CheckIcon className="w-5 h-5" />
                ) : (
                  step.id
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "text-sm font-medium",
                  step.status === "disabled" && "text-muted-foreground"
                )}>
                  {step.title}
                </p>
                <p className={cn(
                  "text-xs text-muted-foreground truncate",
                  step.status === "disabled" && "opacity-60"
                )}>
                  {step.description}
                </p>
              </div>
                {step.status === "active" && (
                  <>
                    {step.id === 1 && !agent ? (
                      emailVerified ? (
                        <Popover open={buildAgentPopoverOpen} onOpenChange={setBuildAgentPopoverOpen}>
                          <PopoverTrigger asChild>
                            <Button size="sm" variant="primary" className="h-7 text-xs ml-2">
                              Start
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-80 p-4">
                            <div className="space-y-3">
                              <h4 className="font-medium text-sm">Choose your platform</h4>
                              <div className="grid grid-cols-2 gap-3">
                                <CreateButton client="twitter" />
                                <CreateButton client="linkedin" />
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      ) : (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button size="sm" variant="outline" className="h-7 text-xs ml-2" disabled>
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
                        className="h-7 text-xs ml-2"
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
          ))}
      </div>
    )
  }

  return (
    <div className="bg-card rounded-lg border p-4 sm:p-6">
      <div className="mb-6">
        <h3 className="text-lg font-semibold">Get Started with Your Agent</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Complete these steps to get your agent up and running
        </p>
      </div>
      
      <div className="relative">
        {/* Progress line background */}
        <div className="absolute top-[60px] left-[60px] right-[60px] h-0.5 bg-muted hidden sm:block" />
        
        {/* Completed progress line (grayed out) */}
        <div 
          className="absolute top-[60px] left-[60px] h-0.5 bg-primary/20 transition-all duration-500 hidden sm:block"
          style={{ width: `calc(${progressWidth}% * (100% - 120px) / 100%)` }}
        />
        
        {/* Steps */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          {steps.map((step) => {
            const isClickable = step.status === "active" && (step.href || step.action)
            
            return (
              <div key={step.id} className="flex flex-col items-center">
                {/* Step box */}
                <div
                  className={cn(
                    "relative w-full p-4 rounded-lg border-2 transition-all duration-300",
                    step.status === "completed" && "bg-primary/10 border-primary/30 opacity-60",
                    step.status === "active" && "bg-card border-primary shadow-lg",
                    step.status === "disabled" && "bg-muted/50 border-muted opacity-60",
                    isClickable && !(step.id === 1 && !agent) && "cursor-pointer hover:shadow-md"
                  )}
                  onClick={isClickable && !(step.id === 1 && !agent) ? step.action : undefined}
                >
                  {/* Step indicator */}
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                        step.status === "completed" && "bg-primary/30 text-primary/70",
                        step.status === "active" && "bg-primary/20 text-primary border-2 border-primary",
                        step.status === "disabled" && "bg-muted text-muted-foreground"
                      )}
                    >
                      {step.status === "completed" ? (
                        <CheckIcon className="w-5 h-5" />
                      ) : step.status === "disabled" ? (
                        <LockIcon className="w-4 h-4" />
                      ) : (
                        <span className="text-sm font-bold">{step.id}</span>
                      )}
                    </div>
                    {step.icon}
                  </div>
                  
                  {/* Step content */}
                  <h4 
                    className={cn(
                      "text-sm font-semibold mb-1",
                      step.status === "disabled" && "text-muted-foreground"
                    )}
                  >
                    {step.title}
                  </h4>
                  <p 
                    className={cn(
                      "text-xs text-muted-foreground mb-3",
                      step.status === "disabled" && "opacity-80"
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
                          <Popover open={buildAgentPopoverOpen} onOpenChange={setBuildAgentPopoverOpen}>
                            <PopoverTrigger asChild>
                              <Button
                                size="sm"
                                variant={step.status === "active" ? "primary" : "outline"}
                                className="w-full h-7 text-xs"
                                onClick={(e) => {
                                  e.stopPropagation()
                                }}
                              >
                                Start
                                <ArrowRightIcon className="w-3 h-3 ml-1" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-4">
                              <div className="space-y-3">
                                <h4 className="font-medium text-sm">Choose your platform</h4>
                                <div className="grid grid-cols-2 gap-3">
                                  <CreateButton client="twitter" />
                                  <CreateButton client="linkedin" />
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
                                className="w-full h-7 text-xs"
                                disabled
                              >
                                Start
                                <ArrowRightIcon className="w-3 h-3 ml-1" />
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
                          className="w-full h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            step.action()
                          }}
                        >
                          {step.id === 4 ? "Deploy" : "Start"}
                          <ArrowRightIcon className="w-3 h-3 ml-1" />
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