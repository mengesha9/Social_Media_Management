"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PlanDetails } from "@/hooks/subscription/types/plan-types"
import { MinusIcon, PlusIcon } from "@heroicons/react/24/outline"
import { UserGroupIcon } from "@heroicons/react/24/solid"

interface PlanAgentsProps {
  planDetails: PlanDetails
  onAddAgent: () => Promise<void>
  onUpdateAgents: (totalAgents: number) => Promise<number>
  showReduceDialog: boolean
  setShowReduceDialog: (show: boolean) => void
  onReduceConfirm: (selectedAgents: string[], renewalDates: Record<string, Date>) => Promise<void>
  getUniqueRenewalDates: () => Date[]
  isCancelled: boolean
}

export default function PlanAgents({
  planDetails,
  onAddAgent,
  onUpdateAgents,
  setShowReduceDialog,
  isCancelled
}: PlanAgentsProps) {
  const agents = planDetails.agents || 0
  const isBasicPlan = planDetails.plan === "basic"
  const isGrowthPlan = planDetails.plan === "growth"
  const agentDetails = planDetails.agentDetails || []

  const handleIncreaseAgents = async () => {
    if (isBasicPlan) {
      // For hourly plan, adding agents is a different process
      await onAddAgent()
    } else if (isGrowthPlan) {
      // For monthly plan, we can directly update the count
      await onUpdateAgents(agents + 1)
    }
  }

  const handleDecreaseAgents = async () => {
    if (agents > 1) {
      setShowReduceDialog(true)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <UserGroupIcon className="w-5 h-5 mr-2" />
          Agents Management
        </CardTitle>
        <CardDescription>
          {isBasicPlan
            ? "Manage your hourly agent allocation"
            : isGrowthPlan
            ? "Add or remove agents from your monthly plan"
            : "Your free plan includes 1 agent"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Current Agents</p>
              <p className="text-sm text-gray-500">
                {agents} agent{agents !== 1 ? "s" : ""} allocated
              </p>
            </div>
            {(isBasicPlan || isGrowthPlan) && !isCancelled && (
              <div className="flex items-center gap-2">
                {agents > 1 && (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleDecreaseAgents}
                    disabled={isCancelled}
                  >
                    <MinusIcon className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleIncreaseAgents}
                  disabled={isCancelled}
                >
                  <PlusIcon className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          {agentDetails.length > 0 && (
            <div className="border rounded-md p-3">
              <p className="text-sm font-medium mb-2">Your Agents</p>
              <ul className="space-y-2">
                {agentDetails.map((agent) => (
                  <li key={agent.id} className="text-sm flex justify-between items-center">
                    <span>{agent.name}</span>
                    <span className="text-xs text-gray-500">
                      Renews: {new Date(agent.renewalDate).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          
          {isGrowthPlan && !isCancelled && (
            <div className="text-sm text-gray-500 mt-2">
              Add more agents to your plan to increase your team&apos;s productivity.
              Each additional agent costs $750/month.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
} 