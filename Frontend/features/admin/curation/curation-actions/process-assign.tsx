"use client"

import { useState } from "react"
import { ProcessTable } from "../../collections/tables/process-table"

import { Button } from "@/components/ui/button"
import { useAgent } from "@/context/admin/agent-provider"
import { updateProcessAgent } from "@/mutations/admin/collections/updateProcessAgent"
import { toast } from "@/utils/toast"
import { elizaAgentTable } from "@squib/db/src/schema/eliza/eliza-schema"
import { InferSelectModel } from "drizzle-orm"

export function ProcessAssign({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const { processes } = useAgent()

  const filteredProcesses = processes.filter(
    (process) => process.agentId !== agent?.id
  )

  const handleAssignProcess = async () => {
    if (!activeId || !agent?.id) return

    setIsUpdating(true)

    try {
      const result = await updateProcessAgent(activeId, agent.id)

      if (result.success) {
        toast({
          title: "Process Assigned Successfully",
          description: `Process has been assigned to agent "${agent.name}".`,
          variant: "success",
        })
        // Clear the selection after successful update
        setActiveId(null)
      } else {
        toast({
          title: "Failed to Assign Process",
          description:
            result.error || "An error occurred while assigning the process.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error assigning process:", error)
      toast({
        title: "Failed to Assign Process",
        description:
          "An unexpected error occurred while assigning the process.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-medium">Assign Process to Agent</h3>
        <p className="text-sm text-gray-600">
          Applying <strong>{agent?.name}</strong> to selected process
        </p>
      </div>

      {activeId && (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={handleAssignProcess}
          disabled={isUpdating}
        >
          {isUpdating ? "Assigning..." : "Assign Process"}
        </Button>
      )}

      <ProcessTable
        checkboxes
        showActions={false}
        activeId={activeId}
        setActiveId={setActiveId}
        filterNoAgent
        data={filteredProcesses}
      />
    </div>
  )
}
