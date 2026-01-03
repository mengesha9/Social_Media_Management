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
import { Progress } from "@/components/ui/progress"
import { resetOnboarding } from "@/mutations/onboarding/resetOnboarding"
import setNotifyUserOnComplete from "@/mutations/onboarding/setNotifyUserOnComplete"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { InferSelectModel, ProgressData, onboardingTable } from "@squib/db"
import { format } from "date-fns"
import { AlertTriangleIcon, CheckCircle2Icon, CircleHelpIcon, Loader2Icon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"

const Loading = () => (
  <div className="flex h-screen items-center justify-center">
    <Loader2Icon className="text-muted-foreground size-14 animate-spin" />
  </div>
)

type GenerationData = {
  status: "running" | "completed" | "failed" | "pending" | "refining"

  data: ProgressData

  startedAt: Date | null
  finishedAt: Date | null
  errorType?: string | null
}

const getStepToOpen = (generationData: GenerationData) => {
  if (
    !generationData.data ||
    generationData.data.length === 0 ||
    generationData.status !== "running"
  ) {
    return undefined
  }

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

// Calculate overall progress across all steps
const calculateOverallProgress = (generationData: GenerationData): number => {
  if (!generationData.data || generationData.data.length === 0) {
    return generationData.status === "completed" ? 100 : 0
  }

  // Calculate total progress by averaging all step items
  let totalProgress = 0
  let totalItems = 0

  for (const section of generationData.data) {
    for (const item of section.data) {
      totalProgress += item.progress
      totalItems++
    }
  }

  return totalItems > 0 ? (totalProgress / totalItems) * 100 : 0
}

export default function GenerationCheckClient({
  user,
  onboarding,
  children,
}: {
  user: UserInfo<{ withAgents: true }>
  onboarding: InferSelectModel<typeof onboardingTable>
  children: React.ReactNode
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const inviteToken = searchParams?.get("invite") || null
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
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout

        const response = await fetch(`/api/generation/status?agentId=${onboarding.agentId}`, {
          method: "GET",
          signal: controller.signal,
        }).catch((fetchError) => {
          // Catch fetch errors immediately to prevent unhandled rejection
          clearTimeout(timeoutId)
          throw fetchError
        })

        clearTimeout(timeoutId)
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
        // Network errors (like during server restart, timeouts, or Safari connection issues)
        // Silently retry with exponential backoff
        const isAbortError = error instanceof Error && error.name === "AbortError"
        const errorMessage = error instanceof Error ? error.message : "Unknown error"

        if (isAbortError) {
          console.warn("Generation status request timed out, retrying...")
        } else {
          console.warn("Network error fetching generation status:", errorMessage)
        }

        // Retry with longer interval (5 seconds) to avoid hammering the server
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

  // Only show full-screen loading if we haven't started generation yet
  // Once generation starts (running/refining/completed/failed), always show the UI
  const shouldShowLoading =
    generationData.status === "pending" &&
    (!generationData.data ||
      generationData.data.length === 0 ||
      !Array.isArray(generationData.data))

  if (shouldShowLoading) {
    return <Loading />
  }

  // Ensure data is always an array to prevent UI crashes during updates
  const progressData = Array.isArray(generationData.data) ? generationData.data : []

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
        <div className="flex items-center gap-2">{children}</div>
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
          {progressData.map((section) => (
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
              <Link
                href={`/build-agent/${onboarding.agentId}/curation${inviteToken ? `?invite=${inviteToken}` : ""}`}
                className="sm:ml-auto"
              >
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
  // Calculate progress by averaging all item progress values
  // This shows real-time progress as items are being worked on
  const totalProgress = section.data.reduce((acc, item) => acc + item.progress, 0)
  const totalCount = section.data.length
  const progress = totalCount > 0 ? totalProgress / totalCount : 0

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
        {/* Section Progress Bar */}
        <div className="mb-3 border-b pb-3">
          <Progress value={progress * 100} className="h-2" />
        </div>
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
                <span className="text-muted-foreground ml-auto text-xs">
                  {Math.round(item.progress * 100)}%
                </span>
              )}
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
