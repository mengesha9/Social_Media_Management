import { CalendarIcon, MinusIcon } from "@heroicons/react/24/outline"
import { PlusIcon, UserMinusIcon, UserPlusIcon } from "lucide-react"

import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { AgentDetails } from "@/hooks/subscription/types"
import { useEffect, useState } from "react"

interface PlanManagementProps {
  plan: string
  extraAgents?: number
  updateAgentsAsync?: (totalAgents: number) => Promise<number>
  onAddAgent: () => Promise<void>
  onRemoveAgent: (subscriptionId: string) => Promise<void>
  agentDetails?: AgentDetails[]
  onUpdateAgentDates?: (agentId: string, newDate: Date) => Promise<void>
}

export default function PlanManagement({
  plan,
  extraAgents = 0,
  updateAgentsAsync,
  onAddAgent,
  onRemoveAgent,
  agentDetails = [],
  onUpdateAgentDates
}: PlanManagementProps) {
  const [agents, setAgents] = useState(extraAgents)
  const [isUpdating, setIsUpdating] = useState(false)
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null)
  const [newDate, setNewDate] = useState<Date | null>(null)

  // Update local state when prop changes
  useEffect(() => {
    setAgents(extraAgents)
  }, [extraAgents])

  // Monthly plans can have agents, hourly plans cannot be adjusted
  if (plan !== "growth") {
    return null
  }

  const handleAgentAmountChange = (direction: "up" | "down") => {
    if (direction === "up") {
      setAgents(agents + 1)
    } else if (direction === "down" && agents > 0) {
      setAgents(agents - 1)
    }
  }

  const handleUpdate = async () => {
    if (!updateAgentsAsync) return;
    
    setIsUpdating(true);
    try {
      // Calculate total agents (base agent + extra agents)
      const totalAgents = agents + 1;
      
      // Call the async function passed from parent
      const result = await updateAgentsAsync(totalAgents);
      
      // If result is different from what we requested, it means
      // the parent component showed a dialog and may have cancelled or modified
      if (result !== totalAgents) {
        // Reset our local state to match the actual state
        setAgents(result - 1);
      }
    } catch (error) {
      console.error("Failed to update agents:", error);
      // Optionally handle error
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDateChange = (agentId: string, dateString: string) => {
    const date = new Date(dateString);
    setSelectedAgent(agentId);
    setNewDate(date);
  };

  const saveNewDate = async () => {
    if (!selectedAgent || !newDate || !onUpdateAgentDates) return;
    
    try {
      await onUpdateAgentDates(selectedAgent, newDate);
      setSelectedAgent(null);
      setNewDate(null);
    } catch (error) {
      console.error("Failed to update agent date:", error);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Management</CardTitle>
        <CardDescription>
          Your Monthly plan includes 1 agent. Add extra agents for $750 each.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex justify-between items-center p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="space-y-1">
            <p className="font-medium">Extra Agents</p>
            <p className="text-sm text-gray-600">
              $750 per additional agent
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => handleAgentAmountChange("down")}
              disabled={agents === 0 || isUpdating}
            >
              <MinusIcon className="w-4 h-4" />
            </Button>
            <div className="w-12 text-center">
              <p className="font-medium">{agents}</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => handleAgentAmountChange("up")}
              disabled={isUpdating}
            >
              <PlusIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        {agents !== extraAgents && (
          <div className="flex justify-end">
            <Button
              variant={agents < extraAgents ? "destructive-outline" : "primary"}
              size="sm"
              className="min-w-24"
              onClick={handleUpdate}
              disabled={isUpdating}
            >
              {isUpdating ? "Updating..." : agents < extraAgents ? "Reduce" : "Increase"}
            </Button>
          </div>
        )}

        {agentDetails.length > 0 && (
          <>
            <Separator className="my-2" />
            <div>
              <h3 className="text-sm font-medium mb-2">Agent Expiration Dates</h3>
              <div className="space-y-2">
                {agentDetails.map((agent) => (
                  <div key={agent.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                    <div>
                      <p className="font-medium">{agent.name}</p>
                      <p className="text-sm text-gray-600">{agent.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center">
                        <CalendarIcon className="w-4 h-4 text-gray-500 mr-2" />
                        <input
                          type="date"
                          className="border border-gray-300 rounded px-2 py-1 text-sm"
                          defaultValue={typeof agent.renewalDate === 'string' ? new Date(agent.renewalDate).toISOString().split('T')[0] : agent.renewalDate.toISOString().split('T')[0]}
                          onChange={(e) => handleDateChange(agent.id, e.target.value)}
                        />
                      </div>
                      {selectedAgent === agent.id && newDate && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={saveNewDate}
                        >
                          Save
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="icon"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => onRemoveAgent(agent.id)}
                      >
                        <UserMinusIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
      
      <CardFooter className="border-t border-gray-100 pt-4 flex flex-col sm:flex-row gap-2">
        <Button
          variant="primary"
          className="w-full sm:w-auto"
          onClick={onAddAgent}
        >
          <UserPlusIcon className="w-4 h-4 mr-2" />
          Add New Agent
        </Button>
      </CardFooter>
    </Card>
  )
}
