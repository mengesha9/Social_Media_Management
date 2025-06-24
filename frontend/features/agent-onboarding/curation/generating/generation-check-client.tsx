"use client"

import { UserInfoWithOnboarding } from "@/types/user"
import { toast } from "@/utils/toast"
import { GenerationStepData } from "@squib/db"
import React, { useEffect, useState } from "react"

type GenerationData = {
  status: "running" | "completed" | "failed" | "pending"

  data: GenerationStepData[]

  startedAt: Date | null
  finishedAt: Date | null
  totalProgress: number

  errors: {
    step: string
    error: string
  }[]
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

    errors: user.onboarding.generationErrors,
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

    const interval = setInterval(checkIfGenerationExists, 10000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div>
      This is where we are gonna have some super super pretty ui for loading
    </div>
  )
}
