"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { resetOnboarding } from "@/mutations/onboarding/resetOnboarding"
import setNotifyUserOnComplete from "@/mutations/onboarding/setNotifyUserOnComplete"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { ProgressData, onboardingTable, InferSelectModel } from "@squib/db"
import { AlertTriangleIcon, CheckCircle2Icon, CircleHelpIcon, Loader2Icon } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChevronRightIcon, AlertCircle } from "lucide-react"
import CreateButton from "@/features/navigation/right-side-menu/create-button"
import { canCreateAgent } from "@/fetches/agent/canCreateAgent"

const Loading = () => (
  <div className="flex h-screen items-center justify-center">
    <Loader2Icon className="text-muted-foreground size-14 animate-spin" />
  </div>
)
import Link from "next/link"
import { useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { format } from "date-fns"
import CreateButtonNew from "@/features/navigation/right-side-menu/create-button-new"

type GenerationData = {
  status: "running" | "completed" | "failed" | "pending" | "refining"

  data: ProgressData

  startedAt: Date | null
  finishedAt: Date | null
  errorType?: string | null
}

const getStepToOpen = (generationData: GenerationData) => {
  if (!generationData.data || generationData.data.length === 0) {
    return undefined
  }

  if (generationData.status !== "running") return undefined

  // Find the section that is currently in progress
  for (const section of generationData.data) {
    const totalProgress = section.data.reduce((acc, item) => acc + item.progress, 0)
    const avgProgress = totalProgress / section.data.length

    // If this section is in progress (not at 0% or 100%)
    if (avgProgress > 0 && avgProgress < 1) {
      return section.name
    }
  }

  return undefined
}

// Component for the Build new Agent button with limit checking
const BuildNewAgentButton = ({ user }: { user: UserInfo }) => {
  const [agentCheck, setAgentCheck] = useState<{
    canCreate: boolean
    currentCount: number
    limit: number
    message: string
    plan?: string
  } | null>(null)

  useEffect(() => {
    const checkAgentLimit = async () => {
      const result = await canCreateAgent()
      setAgentCheck(result)
    }
    checkAgentLimit()
  }, [])

  // Show loading state while checking
  if (!agentCheck) {
    return (
      <Button disabled variant="ghost" className="group/popover">
        Build new Agent
        <ChevronRightIcon className="h-4 w-4" />
      </Button>
    )
  }

  // If user has reached their limit, show disabled button with tooltip
  if (!agentCheck.canCreate) {
    const handleClick = () => {
      if (user.plan === "free") {
        if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
          window.location.href = "/dashboard/agents/checkout-new"
        } else {
          window.location.href = "/dashboard/agents/checkout"
        }
      }
    }

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            disabled={user.plan !== "free"}
            variant="ghost"
            onClick={handleClick}
            className="group/popover opacity-50"
          >
            <AlertCircle className="mr-1 h-4 w-4 text-orange-500" />
            You've hit the agent limit {agentCheck.currentCount}/{agentCheck.limit}
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <p>{agentCheck.message}</p>
        </TooltipContent>
      </Tooltip>
    )
  }

  // User can create more agents - show normal popover
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="group/popover">
          Build new Agent
          <ChevronRightIcon className="h-4 w-4 transition-transform duration-150 group-data-[state=open]/popover:rotate-90" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
              <>
                <CreateButtonNew client="twitter" />
                <CreateButtonNew client="linkedin" />
                <CreateButtonNew client="reddit" />
              </>
            ) : (
              <>
                <CreateButton client="twitter" />
                <CreateButton client="linkedin" />
                <CreateButton client="reddit" />
              </>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default function GenerationCheckClient({
  user,
  onboarding,
}: {
  user: UserInfo
  onboarding: InferSelectModel<typeof onboardingTable>
}) {
  const router = useRouter()
  const [generationData, setGenerationData] = useState<GenerationData>({
    status: onboarding.generationStatus,
    data: onboarding.generationStepData as ProgressData,
    startedAt: onboarding.generationStartedAt,
    finishedAt: onboarding.generationCompletedAt,
  })
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [openItem, setOpenItem] = useState<string | undefined>(getStepToOpen(generationData))
  const [generationFailed, setGenerationFailed] = useState(false)
  const [resetIsLoading, setResetIsLoading] = useState(false)

  useEffect(() => {
    const checkIfGenerationExists = async () => {
      try {
        const response = await fetch(`/api/generation/status?agentId=${onboarding.agentId}`, {
          method: "GET",
        })
        if (!response.ok) {
          if (response.status === 404) {
            // Agent was deleted, stop polling and redirect
            toast({
              title: "Agent not found",
              description: "This agent has been deleted. Redirecting...",
              variant: "destructive",
            })
            // Clear the timeout to stop polling
            if (timeoutRef.current) {
              clearTimeout(timeoutRef.current)
            }
            // Redirect to dashboard after a brief delay
            setTimeout(() => {
              router.push("/dashboard/overview")
            }, 2000)
            return
          }

          // Other errors - continue polling with longer interval
          console.warn("Generation status fetch failed:", response.status)
          // wait longer if it fails, but don't show toast for every network hiccup
          timeoutRef.current = setTimeout(checkIfGenerationExists, 5000)
          return
        }

        const data = await response.json()
        const fixedData = {
          ...data,
          finishedAt:
            typeof data.finishedAt === "string" ? new Date(data.finishedAt) : data.finishedAt,
          startedAt: typeof data.startedAt === "string" ? new Date(data.startedAt) : data.startedAt,
        }
        setGenerationData(fixedData)
        const newOpenItem = getStepToOpen(data)
        if (newOpenItem !== openItem) {
          setOpenItem(newOpenItem)
        }

        // Check for insufficient data error and redirect
        if (data.status === "failed") {
          setGenerationFailed(true)
        }
        if (data.status === "completed") {
          return
        }
        timeoutRef.current = setTimeout(checkIfGenerationExists, 2000)
      } catch (error) {
        // Network errors (like during server restart) - silently retry
        console.warn("Network error fetching generation status:", error)
        timeoutRef.current = setTimeout(checkIfGenerationExists, 5000)
        return
      }
    }

    if (onboarding.generationStatus === "completed") {
      return
    }

    checkIfGenerationExists()

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [router])

  // Clear research localStorage when generation is completed
  useEffect(() => {
    if (generationData.status === "completed") {
      // Research data is already cleared when training starts
    }
  }, [generationData.status])

  if (
    !generationData.data ||
    generationData.data.length === 0 ||
    !Array.isArray(generationData.data)
  ) {
    return <Loading />
  }

  const handleGenerationReset = async () => {
    setResetIsLoading(true)
    const { error } = await resetOnboarding(onboarding.agentId!)
    if (error) {
      toast({
        title: "Error",
        description: "Failed to reset onboarding status",
        variant: "destructive",
      })
    } else {
      router.push(`/build-agent/${onboarding.agentId}/setup`)
    }
    setResetIsLoading(false)
  }

  return (
    <main className="min-h-screen px-8 py-12">
      <nav className="mx-auto flex max-w-screen-xl items-center justify-between">
        <Link
          href="/dashboard/overview"
          className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="xs:w-26 w-22" />
        </Link>
        <div className="flex items-center gap-2">
          <BuildNewAgentButton user={user} />
        </div>
      </nav>
      <section className="mt-12 text-center sm:mt-24">
        <h1 className="mb-2 text-2xl font-medium">
          We are currently building your{" "}
          {onboarding.platform === "twitter"
            ? "Twitter"
            : onboarding.platform === "linkedin"
              ? "LinkedIn"
              : "Reddit"}{" "}
          Persona
        </h1>
        <p className="text-muted-foreground mb-8 text-sm">
          This step may take up to 15 minutes to complete. Feel free to leave this page and come
          back later.
        </p>
        <Accordion
          type="single"
          value={openItem}
          onValueChange={setOpenItem}
          collapsible
          className="mx-auto flex w-full max-w-screen-md flex-col items-center gap-2"
        >
          {generationData.status === "pending" ? (
            <div className="flex w-full items-center justify-start gap-2 rounded-lg border p-1">
              <div className="rounded-md border p-2">
                <Loader2Icon className="text-muted-foreground size-5 animate-spin" />
              </div>
              <p className="text-sm font-normal">Getting everything ready...</p>
              <span className="text-muted-foreground bg-muted mr-2 ml-auto rounded-md border px-1.5 py-0.5 text-xs">
                0%
              </span>
            </div>
          ) : (
            <div className="flex w-full items-center justify-start gap-2 rounded-lg border p-1 opacity-75">
              <div className="bg-primary-background border-primary-border rounded-md border p-2">
                <CheckCircle2Icon className="text-primary-foreground size-5" />
              </div>
              <p className="text-sm font-normal">Got everything ready</p>
              <span className="text-muted-foreground bg-muted mr-2 ml-auto rounded-md border px-1.5 py-0.5 text-xs">
                100%
              </span>
            </div>
          )}
          {generationData.data &&
            generationData.data.map((section) => (
              <ListStepDisplay
                key={section.name}
                generationData={generationData}
                generationFailed={generationFailed}
                section={section}
              />
            ))}
        </Accordion>
        {generationFailed && (
          <div className="border-destructive-border bg-destructive-background/60 mx-auto mt-8 flex w-full max-w-screen-md items-center justify-start gap-2 rounded-lg border p-1">
            <div className="bg-destructive-background border-destructive-border rounded-md border p-2">
              <AlertTriangleIcon className="text-destructive-foreground size-5" />
            </div>
            <p className="pr-10 text-left text-sm font-normal">
              We were not able to create your persona. Please try again.
            </p>
            <Button
              hoverArrow
              variant="outline"
              onClick={handleGenerationReset}
              loading={resetIsLoading}
            >
              Add more information
            </Button>
          </div>
        )}
        {generationData.status === "completed" && (
          <>
            {generationData.finishedAt && generationData.startedAt && (
              <div className="mx-auto mt-1 flex w-full max-w-screen-md items-center justify-between">
                <span className="text-muted-foreground text-xs">
                  Finished at:{" "}
                  {generationData.finishedAt
                    ? format(generationData.finishedAt, "MMM d, yyyy h:mm a")
                    : "Unknown time"}
                </span>
              </div>
            )}
            <div className="border-primary-border bg-primary-background/60 mx-auto mt-8 flex w-full max-w-screen-md flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:gap-2 sm:p-1">
              <div className="flex items-center gap-2">
                <div className="bg-primary-background border-primary-border rounded-md border p-2">
                  <CheckCircle2Icon className="text-primary-foreground size-5" />
                </div>
                <p className="text-sm font-normal">Your Persona was successfully created!</p>
              </div>
              <Link href={`/build-agent/${onboarding.agentId}/curation`} className="sm:ml-auto">
                <Button hoverArrow variant="outline" className="w-full sm:w-auto">
                  See your Persona
                </Button>
              </Link>
            </div>
          </>
        )}
        {(generationData.status === "pending" || generationData.status === "running") && (
          <SendEmailButton onboarding={onboarding} />
        )}
      </section>

      {/* Help button positioned to mirror nav structure exactly */}
      <div className="fixed right-0 bottom-8 left-0 px-8">
        <nav className="mx-auto flex max-w-screen-xl items-center justify-between">
          <div></div> {/* Empty spacer to mirror left side */}
          <div className="flex items-center gap-2">
            <Link
              href="https://cal.com/team/squib/support"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="ghost">
                Help <CircleHelpIcon className="size-4" />
              </Button>
            </Link>
          </div>
        </nav>
      </div>
    </main>
  )
}

const SendEmailButton = ({
  onboarding,
}: {
  onboarding: InferSelectModel<typeof onboardingTable>
}) => {
  const [willSend, setWillSend] = useState(onboarding.notifyUserOnComplete)
  const [isLoading, setIsLoading] = useState(false)

  const handleSendEmail = async () => {
    setIsLoading(true)
    const { success } = await setNotifyUserOnComplete(onboarding.id)
    if (success) {
      setWillSend(true)
    } else {
      toast({
        title: "Error",
        description: "Please try again.",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }

  return (
    <div className="mt-16 flex flex-col items-center gap-4">
      <span className="text-muted-foreground text-center text-base">
        {willSend
          ? "We will send you an email when your Persona is ready."
          : "Want us to notify you when your Persona is ready?"}
      </span>
      {!willSend && (
        <Button
          variant="outline"
          onClick={handleSendEmail}
          loading={isLoading}
          className="rounded-full px-8 py-6 text-base"
        >
          Send me an email
        </Button>
      )}
    </div>
  )
}

const ListStepDisplay = ({
  generationData,
  generationFailed,
  section,
}: {
  generationData: GenerationData
  generationFailed: boolean
  section: ProgressData[number]
}) => {
  const progress = section.data.reduce((acc, item) => acc + item.progress, 0) / section.data.length
  const isRunning = progress !== 1 && progress !== 0
  const isDone = isRunning ? false : progress === 1
  const errorCount = section.data.reduce((acc, item) => acc + (item.error ? 1 : 0), 0)
  const hasError = errorCount > 0

  return (
    <AccordionItem
      value={section.name}
      className={`${isRunning ? "" : "opacity-75"} w-full rounded-lg border`}
    >
      <AccordionTrigger className="hover:bg-accent flex cursor-pointer items-center justify-start gap-2 rounded-lg p-1">
        <div
          className={`${isDone ? (errorCount > 0 ? "bg-warning-background border-warning-border" : "bg-primary-background border-primary-border") : "bg-muted"} rounded-md border p-2`}
        >
          {isDone ? (
            errorCount > 0 ? (
              <AlertTriangleIcon className="text-warning size-5" />
            ) : (
              <CheckCircle2Icon className="text-primary-foreground size-5" />
            )
          ) : isRunning ? (
            generationFailed ? (
              <AlertTriangleIcon className="text-destructive-foreground size-5" />
            ) : (
              <Loader2Icon className="text-muted-foreground size-5 animate-spin" />
            )
          ) : (
            <div className="size-5 rounded-full border" />
          )}
        </div>
        <p className="text-sm font-normal">{section.label}</p>
        <div className="mr-2 ml-auto flex items-center gap-1">
          {errorCount > 0 && (
            <span className="text-destructive-foreground bg-destructive-background border-destructive-border flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs">
              <AlertTriangleIcon className="size-3" />
              {errorCount}
            </span>
          )}
          <span className="text-muted-foreground bg-muted rounded-md border px-1.5 py-0.5 text-xs">
            {(progress * 100).toFixed(0)}%
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 py-2 text-left">
        <div className="flex flex-col gap-1">
          {section.data.map((item) => (
            <div key={item.name} className={`flex items-center`}>
              <div className={`mr-2 flex w-4 justify-center ${item.error && "mt-1.5 mb-auto"}`}>
                {item.progress !== 0 && item.progress !== 1 && (
                  <Loader2Icon className="size-3 animate-spin" />
                )}
                {item.progress === 0 && <div className="bg-muted size-2.5 rounded-full border" />}
                {item.progress === 1 &&
                  (item.error ? (
                    <div className="bg-destructive-background border-destructive-border size-2.5 rounded-full border" />
                  ) : (
                    <div className="bg-primary-background border-primary-border size-2.5 rounded-full border" />
                  ))}
              </div>
              <div className="flex flex-col gap-1">
                <span
                  className={`text-sm ${item.progress !== 0 && item.progress !== 1 ? "text-foreground font-medium" : item.error ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {item.label}
                </span>
                {item.error && (
                  <span className="text-destructive flex items-center gap-1 text-xs">
                    <AlertTriangleIcon className="size-2.5" />
                    {item.error}
                  </span>
                )}
              </div>

              {item.progress !== 0 && item.progress !== 1 && (
                <span className="text-muted-foreground ml-2 text-xs">
                  {(item.progress * 100).toFixed(0)}% complete
                </span>
              )}
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
