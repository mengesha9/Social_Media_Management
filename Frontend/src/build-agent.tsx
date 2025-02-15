import React, { useEffect, useState } from "react"
import { GridSection } from "../components/GridSection"
import { AgentLoading } from "../components/AgentLoading"

const BuildAgent: React.FC = () => {
  const [isLoadingPosts, setIsLoadingPosts] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingStatus, setLoadingStatus] = useState(
    "Initializing post generation..."
  )
  const [isInitializing, setIsInitializing] = useState(true)
  const [showSuccess, setShowSuccess] = useState(false)
  const [agentId, setAgentId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (isLoadingPosts) {
      let currentProgress = 0
      let timers: NodeJS.Timeout[] = []

      // Quick progress to 30%
      const fastProgress = setInterval(() => {
        currentProgress += 2
        setLoadingProgress(currentProgress)
        setLoadingStatus("Initializing post generation...")
        if (currentProgress >= 30) {
          clearInterval(fastProgress)

          // Slower progress to 60%
          const slowProgress = setInterval(() => {
            currentProgress += 0.3
            setLoadingProgress(currentProgress)
            setLoadingStatus("Generating sample posts...")
            if (currentProgress >= 60) {
              clearInterval(slowProgress)

              // Quick progress to 85%
              const quickProgress = setInterval(() => {
                currentProgress += 1.5
                setLoadingProgress(currentProgress)
                if (currentProgress >= 85) {
                  clearInterval(quickProgress)
                  setLoadingStatus("Finalizing posts...")

                  // Very slow progress until posts are ready
                  const finalProgress = setInterval(() => {
                    currentProgress += 0.1
                    setLoadingProgress(currentProgress)
                    if (currentProgress >= 95) {
                      clearInterval(finalProgress)
                    }
                  }, 200)
                  timers.push(finalProgress)
                }
              }, 50)
              timers.push(quickProgress)
            }
          }, 100)
          timers.push(slowProgress)
        }
      }, 30)
      timers.push(fastProgress)

      return () => {
        timers.forEach((timer) => clearInterval(timer))
      }
    }
  }, [isLoadingPosts])

  return (
    <GridSection columns={3}>
      {isLoadingPosts ? (
        <AgentLoading
          loadingProgress={loadingProgress}
          loadingStatus={loadingStatus}
          type="posts"
        />
      ) : isInitializing ? (
        <AgentLoading
          loadingProgress={loadingProgress}
          loadingStatus={loadingStatus}
          showSuccess={showSuccess}
          createdAgentId={agentId || ""}
          type="agent"
        />
      ) : isLoading ? (
        <div>Loading</div>
      ) : (
        <div>Build Component</div>
      )}
    </GridSection>
  )
}

export default BuildAgent
