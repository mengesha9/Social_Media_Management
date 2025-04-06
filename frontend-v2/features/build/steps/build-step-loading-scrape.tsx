"use client"
import { Button } from "@/components/ui/button"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { AGENT_API_STATUS_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { RefreshCcw } from "lucide-react"
import React, { useEffect, useState } from "react"

export default function BuildStepLoadingScrape() {
  const { user } = useAgentBuild()
  const [loadingPercentage, setLoadingPercentage] = useState(0)
  const { setStep } = useAgentBuild()

  const getLoadingPercentage = async () => {
    const res = await fetchWithAuthClient(
      `${AGENT_API_STATUS_URL}?userId=${user.id}`
    )
    const data = await res.json()
    setLoadingPercentage(data.loadingPercentage)
  }

  useEffect(() => {
    const interval = setInterval(() => {
      getLoadingPercentage()
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="flex flex-col items-center justify-center">
      <h1>Loading...</h1>
      <RefreshCcw className="h-10 w-10 animate-spin" />
      <Button disabled={loadingPercentage !== 100} onClick={() => setStep(3)}>
        Next
      </Button>
    </div>
  )
}
