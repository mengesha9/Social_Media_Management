"use client"

import { useState } from "react"
import { AgentTable } from "../../collections/tables/agent-table"

import { Button } from "@/components/ui/button"
import { useCharacter } from "@/context/admin/character-provider"
import { createCurationAgent } from "@/mutations/admin/collections/createCurationAgent"
import { updateAgentWithCharacter } from "@/mutations/agent/updateAgent"
import { toast } from "@/utils/toast"

export function CurationAssign() {
  const { characterData, agents } = useCharacter()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  const handleAssignAgent = async () => {
    if (!activeId) return

    setIsUpdating(true)

    try {
      const result = await updateAgentWithCharacter({
        agentId: activeId,
        characterData,
      })

      if (result.success) {
        toast({
          title: "Agent Updated Successfully",
          description:
            "The agent has been updated with the character information.",
          variant: "success",
        })
        // Optionally clear the selection after successful update
        setActiveId(null)
      } else {
        toast({
          title: "Failed to Update Agent",
          description:
            result.error || "An error occurred while updating the agent.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating agent:", error)
      toast({
        title: "Failed to Update Agent",
        description: "An unexpected error occurred while updating the agent.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCreateNewAgent = async () => {
    setIsCreating(true)

    try {
      const result = await createCurationAgent({
        characterData,
        userId: characterData.userId,
      })

      if (result.success) {
        toast({
          title: "Agent Created Successfully",
          description: `New agent created with ID: ${result.agentId}`,
          variant: "success",
        })
        // Refresh the agents list or redirect to the new agent
        window.location.reload()
      } else {
        toast({
          title: "Failed to Create Agent",
          description:
            result.error || "An error occurred while creating the agent.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error creating agent:", error)
      toast({
        title: "Failed to Create Agent",
        description: "An unexpected error occurred while creating the agent.",
        variant: "destructive",
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={handleCreateNewAgent}
          disabled={isCreating}
        >
          {isCreating ? "Creating..." : "Create New Agent"}
        </Button>
        {activeId && (
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={handleAssignAgent}
            disabled={isUpdating}
          >
            {isUpdating ? "Assigning..." : "Assign Agent"}
          </Button>
        )}
      </div>
      <AgentTable
        checkboxes
        showActions={false}
        activeId={activeId}
        setActiveId={setActiveId}
        data={agents}
      />
    </div>
  )
}
