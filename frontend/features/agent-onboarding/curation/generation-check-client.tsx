"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import SignoutButton from "@/components/custom/sign-out-button"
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
import { GenerationStepData, onboardingTable, InferSelectModel } from "@squib/db"
import { AlertTriangleIcon, CheckCircle2Icon, CircleHelpIcon, Loader2Icon } from "lucide-react"

const Loading = () => (
  <div className="flex h-screen items-center justify-center">
    <Loader2Icon className="text-muted-foreground size-14 animate-spin" />
  </div>
)
import Link from "next/link"
import { useRouter } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { format } from "date-fns"

type GenerationData = {
  status: "running" | "completed" | "failed" | "pending" | "refining"

  data: GenerationStepData

  startedAt: Date | null
  finishedAt: Date | null
  errorType?: string | null
}

const getStepToOpen = (generationData: GenerationData) => {
  if (!generationData.data) {
    return undefined
  }

  const twitterProgressSum = generationData.data.scrapingTwitter.data.reduce(
    (acc, user) => acc + user.progress,
    0,
  )
  const websiteProgressSum = generationData.data.scrapingWebsite.data.reduce(
    (acc, user) => acc + user.progress,
    0,
  )
  const linkedInProgressSum = generationData.data.scrapingLinkedIn.data.reduce(
    (acc, user) => acc + user.progress,
    0,
  )
  const generationProgressSum = generationData.data.generation.data.reduce(
    (acc, user) => acc + user.progress,
    0,
  )
  const fineTuningProgressSum = generationData.data.fineTuning.data.reduce(
    (acc, user) => acc + user.progress,
    0,
  )
  if (generationData.status !== "running") return undefined
  if (twitterProgressSum !== 0 && twitterProgressSum !== 1) return "scrapingTwitter"
  if (websiteProgressSum !== 0 && websiteProgressSum !== 1) return "scrapingWebsite"
  if (linkedInProgressSum !== 0 && linkedInProgressSum !== 1) return "scrapingLinkedIn"
  if (generationProgressSum !== 0 && generationProgressSum !== 1) return "generation"
  if (fineTuningProgressSum !== 0 && fineTuningProgressSum !== 1) return "fineTuning"
  return undefined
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
    data: onboarding.generationStepData as GenerationStepData,
    startedAt: onboarding.generationStartedAt,
    finishedAt: onboarding.generationCompletedAt,
  })
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [openItem, setOpenItem] = useState<string | undefined>(getStepToOpen(generationData))
  const [generationFailed, setGenerationFailed] = useState(false)
  const [resetIsLoading, setResetIsLoading] = useState(false)

  useEffect(() => {
    const checkIfGenerationExists = async () => {
      const response = await fetch(`/api/generation/status?agentId=${onboarding.agentId}`, {
        method: "GET",
      })
      if (!response.ok) {
        toast({
          title: "Error",
          description: "Failed to fetch generation data",
          variant: "destructive",
        })
        console.log("Failed to fetch generation data", response.status)
        // wait longer if it fails
        timeoutRef.current = setTimeout(checkIfGenerationExists, 30000)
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
      if (data.status === "failed" && data.errorType === "insufficient_data") {
        setGenerationFailed(true)
      }
      if (data.status === "completed") {
        return
      }
      timeoutRef.current = setTimeout(checkIfGenerationExists, 10000)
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

  if (!generationData.data) {
    return <Loading />
  }

  const handleGenerationReset = async () => {
    setResetIsLoading(true)
    const { error } = await resetOnboarding(user.id)
    if (error) {
      console.error("Failed to reset onboarding status")
      toast({
        title: "Error",
        description: "Failed to reset onboarding status",
        variant: "destructive",
      })
    } else {
      window.location.reload()
    }
    setResetIsLoading(false)
  }

  return (
    <main className="min-h-screen px-8 py-4">
      <nav className="mx-auto flex max-w-screen-xl items-center justify-between">
        <Link href="/dashboard/overview" className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2">
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="xs:w-26 w-22" />
        </Link>
        <div className="flex items-center gap-2">
          <Link href="https://cal.com/team/squib/support" target="_blank" rel="noopener noreferrer">
            <Button variant="ghost">
              Help <CircleHelpIcon className="size-4" />
            </Button>
          </Link>
          <SignoutButton />
        </div>
      </nav>
      <section className="mt-12 text-center sm:mt-24">
        <h1 className="mb-2 text-2xl font-medium">
          We are currently building your {onboarding.platform === "twitter" ? "Twitter" : "LinkedIn"}{" "}
          Persona
        </h1>
        <p className="text-muted-foreground mb-8 text-sm">
          This step may take up to 10 minutes to complete. Feel free to leave this page and come back
          later.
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
                12%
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
          {!generationData.data.scrapingTwitter.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="scrapingTwitter"
              queued="X data"
              running="Gathering X data..."
              finished="Gathered X data"
            />
          )}
          {!generationData.data.scrapingWebsite.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="scrapingWebsite"
              queued="Website data"
              running="Gathering website data..."
              finished="Gathered website data"
            />
          )}
          {!generationData.data.scrapingLinkedIn.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="scrapingLinkedIn"
              queued="LinkedIn data"
              running="Gathering LinkedIn data..."
              finished="Gathered LinkedIn data"
            />
          )}
          {!generationData.data.parseFiles.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="parseFiles"
              queued="Parsing files..."
              running="Parsing files..."
              finished="Parsed files"
            />
          )}
          {!generationData.data.generation.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="generation"
              queued="Create your Persona"
              running="Creating your Persona..."
              finished="Created your Persona"
            />
          )}
          {!generationData.data.fineTuning.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              generationFailed={generationFailed}
              property="fineTuning"
              queued="Fine tune your Persona"
              running="Fine tuning your Persona..."
              finished="Fine tuned your Persona"
            />
          )}
        </Accordion>
        {generationFailed && (
          <div className="border-destructive-border bg-destructive-background/60 mx-auto mt-8 flex w-full max-w-screen-md items-center justify-start gap-2 rounded-lg border p-1">
            <div className="bg-destructive-background border-destructive-border rounded-md border p-2">
              <AlertTriangleIcon className="text-destructive-foreground size-5" />
            </div>
            <p className="pr-10 text-left text-sm font-normal">
              We need more information to create your persona. Please provide additional details.
            </p>
            <Button hoverArrow variant="outline" onClick={handleGenerationReset}>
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
            <div className="border-primary-border bg-primary-background/60 mx-auto mt-8 flex w-full max-w-screen-md items-center justify-start gap-2 rounded-lg border p-1">
              <div className="bg-primary-background border-primary-border rounded-md border p-2">
                <CheckCircle2Icon className="text-primary-foreground size-5" />
              </div>
              <p className="text-sm font-normal">Your Persona was successfully created!</p>
              <Link href={`/build-agent/${onboarding.agentId}/curation`} className="ml-auto">
                <Button hoverArrow variant="outline">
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

  if (willSend) {
    return (
      <div className="mt-16 flex flex-col items-center gap-2">
        <span className="text-muted-foreground text-sm">
          We will send you an email when your Persona is ready.
        </span>
      </div>
    )
  }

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
    <div className="mt-16 flex flex-col items-center gap-2">
      <span className="text-muted-foreground text-sm">
        Want us to notify you when your Persona is ready?
      </span>
      <Button variant="outline" onClick={handleSendEmail} loading={isLoading}>
        Send me an Email
      </Button>
    </div>
  )
}

const ListStepDisplay = ({
  generationData,
  generationFailed,
  property,
  queued,
  running,
  finished,
}: {
  generationData: GenerationData
  generationFailed: boolean
  property: keyof GenerationData["data"]
  queued: string
  running: string
  finished: string
}) => {
  const progress =
    generationData.data[property].data.reduce((acc, user) => acc + user.progress, 0) /
    generationData.data[property].data.length
  const isRunning = progress !== 1 && progress !== 0
  const isDone = isRunning ? false : progress === 1
  const errorSum = generationData.data[property].data.reduce(
    (acc, user) => acc + (user.error ? (Array.isArray(user.error) ? user.error.length : 1) : 0),
    0,
  )
  const hasError = errorSum > 0

  return (
    <AccordionItem
      value={property}
      className={`${isRunning ? "" : "opacity-75"} w-full rounded-lg border`}
    >
      <AccordionTrigger className="hover:bg-accent flex cursor-pointer items-center justify-start gap-2 rounded-lg p-1">
        <div
          className={`${isDone ? (errorSum > 0 ? "bg-warning-background border-warning-border" : "bg-primary-background border-primary-border") : "bg-muted"} rounded-md border p-2`}
        >
          {isDone ? (
            errorSum > 0 ? (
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
        <p className="text-sm font-normal">
          {progress === 1 && finished}
          {progress === 0 && queued}
          {progress !== 1 && progress !== 0 && running}
        </p>
        <div className="mr-2 ml-auto flex items-center gap-1">
          {errorSum > 0 && (
            <span className="text-destructive-foreground bg-destructive-background border-destructive-border flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs">
              <AlertTriangleIcon className="size-3" />
              {errorSum}
            </span>
          )}
          <span className="text-muted-foreground bg-muted rounded-md border px-1.5 py-0.5 text-xs">
            {(progress * 100).toFixed(0)}%
          </span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 py-2 text-left">
        <div className="flex flex-col gap-1">
          {generationData.data[property].data.map((d) => (
            <div key={d.name} className={`flex items-center`}>
              <div className={`mr-2 flex w-4 justify-center ${hasError && "mt-1.5 mb-auto"}`}>
                {d.progress !== 0 && d.progress !== 1 && (
                  <Loader2Icon className="size-3 animate-spin" />
                )}
                {d.progress === 0 && <div className="bg-muted size-2.5 rounded-full border" />}
                {d.progress === 1 &&
                  (hasError ? (
                    <div className="bg-destructive-background border-destructive-border size-2.5 rounded-full border" />
                  ) : (
                    <div className="bg-primary-background border-primary-border size-2.5 rounded-full border" />
                  ))}
              </div>
              <div className="flex flex-col gap-1">
                <span
                  className={`text-sm ${d.progress !== 0 && d.progress !== 1 ? "text-foreground font-medium" : hasError ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {d.name}
                </span>
                {hasError && (
                  <>
                    {Array.isArray(d.error) ? (
                      <div className="flex flex-col">
                        {d.error.map((e) => (
                          <span key={e} className="text-destructive flex items-center gap-1">
                            <AlertTriangleIcon className="size-2.5" />
                            {e}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-destructive flex items-center gap-1">
                        <AlertTriangleIcon className="size-2.5" />
                        {d.error}
                      </span>
                    )}
                  </>
                )}
              </div>

              {d.progress !== 0 && d.progress !== 1 && (
                <span className="text-muted-foreground ml-2">
                  {(d.progress * 100).toFixed(0)}% complete
                </span>
              )}
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}
