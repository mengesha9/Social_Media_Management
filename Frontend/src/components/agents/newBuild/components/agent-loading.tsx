import React from "react"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import Image from "next/image"
import getPublicUrl from "@/lib/getPublicUrl"

interface AgentLoadingProps {
  loadingProgress?: number
  loadingStatus?: string
  showSuccess?: boolean
  createdAgentId?: string
  type?: "agent" | "posts"
  hideHeaderAndSidebar?: boolean
}

const AgentLoading = ({
  loadingProgress = 0,
  loadingStatus,
  showSuccess = false,
  createdAgentId,
  type = "agent",
  hideHeaderAndSidebar = false,
}: AgentLoadingProps) => {
  const router = useRouter()

  const getLoadingStatus = (progress: number, customStatus?: string) => {
    if (customStatus) return customStatus

    if (progress < 24) return "Initializing agent..."
    if (progress < 72) return "Loading personality matrix..."
    if (progress < 100) return "Establishing connections..."
    return "Ready to engage"
  }

  if (type === "posts") {
    return (
      <div className="flex flex-col items-center justify-center w-full py-12">
        <Image
          src={`${getPublicUrl()}/branding/internal/squib.svg`}
          alt="Squib"
          width={128}
          height={128}
          className="mb-12 rounded-lg"
          priority
        />
        <div className="w-full mb-8 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <Progress value={loadingProgress} className="h-2" />
          <div className="flex justify-between items-center mt-2">
            <span className="text-sm text-gray-600">
              {loadingStatus || "Generating sample posts..."}
            </span>
            <span className="text-sm font-medium text-gray-900">
              {Math.round(loadingProgress)}%
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`flex flex-col items-center justify-center w-full py-12 ${hideHeaderAndSidebar ? "min-h-screen" : ""}`}
    >
      {!showSuccess ? (
        <>
          <Image
            src={`${getPublicUrl()}/branding/internal/squib.svg`}
            alt="Squib"
            width={128}
            height={128}
            className="mb-12 rounded-lg"
            priority
          />
          <div className="w-full mb-8 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <Progress value={loadingProgress} className="h-2" />
            <div className="flex justify-between items-center mt-2">
              <span className="text-sm text-gray-600">
                {getLoadingStatus(loadingProgress, loadingStatus)}
              </span>
              <span className="text-sm font-medium text-gray-900">
                {Math.round(loadingProgress)}%
              </span>
            </div>
          </div>
          <h2 className="text-xl font-semibold text-center">
            Creating Your Agent...
          </h2>
          <p className="mt-2 text-gray-600 text-center">
            This may take a few moments
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center text-center">
          <Image
            src={`${getPublicUrl()}/branding/internal/complete.svg`}
            alt="Complete"
            width={200}
            height={200}
            className="mb-8"
            priority
          />
          <h2 className="text-2xl font-semibold mb-3 max-w-lg">
            Congratulations! Your agent has been deployed
          </h2>
          <p className="text-gray-600 mb-12 max-w-lg">
            To see your agent in the wild, check the analytics tab
          </p>
          <div className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => router.push(`/dashboard/ai-agents`)}
            >
              Dashboard
            </Button>
            <Button
              onClick={() =>
                router.push(`/dashboard/ai-agents/analytics/${createdAgentId}`)
              }
            >
              Go to Analytics
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AgentLoading
