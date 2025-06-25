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
import { UserInfoWithOnboarding } from "@/types/user"
import { toast } from "@/utils/toast"
import { GenerationStepData } from "@squib/db"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CircleHelpIcon,
  Loader2Icon,
} from "lucide-react"
import Link from "next/link"
import React, { useEffect, useState } from "react"

const exampleFinal = {
  status: "running",
  data: {
    scrapingTwitter: {
      data: [
        {
          name: "realDonaldTrump",
          error: "Not enough data for Donald Trump",
          progress: 1,
        },
        {
          name: "PeteHegseth",
          error: null,
          progress: 1,
        },
        {
          name: "mtgreenee",
          error: null,
          progress: 1,
        },
        {
          name: "RealAlexJones",
          error: null,
          progress: 1,
        },
        {
          name: "Cobratate",
          error: null,
          progress: 1,
        },
      ],
      isSkipping: false,
      totalProgress: 1,
    },
    scrapingWebsite: {
      data: [
        {
          name: "dominicclerici.com",
          error: null,
          progress: 1,
        },
        {
          name: "google.com",
          error: "Failed to reach google.com",
          progress: 1,
        },
        {
          name: "reddit.com/donaldtrump",
          error: null,
          progress: 0.25,
        },
      ],
      isSkipping: false,
      totalProgress: 0.7,
    },
    scrapingLinkedIn: {
      data: [
        {
          name: "Linkedin profile",
          error: null,
          progress: 0,
        },
        {
          name: "Optimize data",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: false,
    },
    generation: {
      data: [],
      totalProgress: 0,
      isSkipping: false,
    },
    fineTuning: {
      data: [],
      totalProgress: 0,
      isSkipping: false,
    },
  },
  startedAt: null,
  finishedAt: null,
  totalProgress: 0,
}

type GenerationData = {
  status: "running" | "completed" | "failed" | "pending" | "refining"

  data: GenerationStepData

  startedAt: Date | null
  finishedAt: Date | null
  totalProgress: number
}

export default function GenerationCheckClient({
  user,
}: {
  user: UserInfoWithOnboarding
}) {
  const [generationData, setGenerationData] = useState<GenerationData>({
    status: user.onboarding.generationStatus,
    data: user.onboarding.generationStepData,
    startedAt: user.onboarding.generationStartedAt,
    finishedAt: user.onboarding.generationCompletedAt,
    totalProgress: 0,
  })

  useEffect(() => {
    const checkIfGenerationExists = async () => {
      const response = await fetch(`/api/generation/status`, {
        method: "GET",
      })
      if (!response.ok) {
        toast({
          title: "Error",
          description: "Failed to fetch generation data",
          variant: "destructive",
        })
        console.log("Failed to fetch generation data", response.status)
        return
      }
      const data = await response.json()
      console.log(data)
      setGenerationData(data)
    }

    checkIfGenerationExists()

    const interval = setInterval(checkIfGenerationExists, 5000)

    return () => clearInterval(interval)
  }, [])

  return (
    <main className="min-h-screen px-8 py-4">
      <nav className="mx-auto flex max-w-screen-xl items-center justify-between">
        <Link
          href="/"
          className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-26" />
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost">
            Help <CircleHelpIcon className="size-4" />
          </Button>
          <SignoutButton />
        </div>
      </nav>
      <section className="mt-24 text-center">
        <h1 className="mb-2 text-2xl font-medium">
          We are currently building your Persona
        </h1>
        <p className="text-muted-foreground mb-8 text-sm">
          This can take a while, feel free to leave this page and come back
          later.
        </p>
        <Accordion
          type="single"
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
              <div className="bg-success-background border-success-border rounded-md border p-2">
                <CheckCircle2Icon className="text-success size-5" />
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
              property="scrapingTwitter"
              queued="X data"
              running="Gathering X data..."
              finished="Gathered X data"
            />
          )}
          {!generationData.data.scrapingWebsite.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              property="scrapingWebsite"
              queued="Website data"
              running="Gathering Website data..."
              finished="Gathered Website data"
            />
          )}
          {!generationData.data.scrapingLinkedIn.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              property="scrapingLinkedIn"
              queued="LinkedIn data"
              running="Gathering LinkedIn data..."
              finished="Gathered LinkedIn data"
            />
          )}
          {!generationData.data.generation.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              property="generation"
              queued="Create your Persona"
              running="Creating your Persona..."
              finished="Created your Persona"
            />
          )}
          {!generationData.data.fineTuning.isSkipping && (
            <ListStepDisplay
              generationData={generationData}
              property="fineTuning"
              queued="Fine tune your Persona"
              running="Fine tuning your Persona..."
              finished="Fine tuned your Persona"
            />
          )}
        </Accordion>
      </section>
    </main>
  )
}

const ListStepDisplay = ({
  generationData,
  property,
  queued,
  running,
  finished,
}: {
  generationData: GenerationData
  property: keyof GenerationData["data"]
  queued: string
  running: string
  finished: string
}) => {
  const progress =
    generationData.data[property].data.reduce(
      (acc, user) => acc + user.progress,
      0
    ) / generationData.data[property].data.length
  const isRunning = progress !== 1 && progress !== 0
  const isDone = isRunning ? false : progress === 1
  const errorSum = generationData.data[property].data.reduce(
    (acc, user) => acc + (user.error ? 1 : 0),
    0
  )

  return (
    <AccordionItem
      value={property}
      className={`${isRunning ? "" : "opacity-75"} w-full rounded-lg border`}
    >
      <AccordionTrigger className="hover:bg-accent flex cursor-pointer items-center justify-start gap-2 rounded-lg p-1">
        <div
          className={`${isDone ? (errorSum > 0 ? "bg-warning-background border-warning-border" : "bg-success-background border-success-border") : "bg-muted"} rounded-md border p-2`}
        >
          {isDone ? (
            errorSum > 0 ? (
              <AlertTriangleIcon className="text-warning size-5" />
            ) : (
              <CheckCircle2Icon className="text-success size-5" />
            )
          ) : isRunning ? (
            <Loader2Icon className="text-muted-foreground size-5 animate-spin" />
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
              <div
                className={`mr-2 flex w-4 justify-center ${d.error && "mt-1.5 mb-auto"}`}
              >
                {d.progress !== 0 && d.progress !== 1 && (
                  <Loader2Icon className="size-3 animate-spin" />
                )}
                {d.progress === 0 && (
                  <div className="bg-muted size-2.5 rounded-full border" />
                )}
                {d.progress === 1 &&
                  (d.error ? (
                    <div className="bg-destructive-background border-destructive-border size-2.5 rounded-full border" />
                  ) : (
                    <div className="bg-success-background border-success-border size-2.5 rounded-full border" />
                  ))}
              </div>
              <div className="flex flex-col gap-1">
                <span
                  className={`text-sm ${d.progress !== 0 && d.progress !== 1 ? "text-foreground font-medium" : d.error ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {d.name}
                </span>
                {d.error && (
                  <span className="text-destructive flex items-center gap-1">
                    <AlertTriangleIcon className="size-2.5" />
                    {d.error}
                  </span>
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
