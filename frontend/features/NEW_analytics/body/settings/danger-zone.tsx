import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Button } from "@/components/ui/button"
import { ChevronDownIcon, Trash2Icon } from "lucide-react"
import { toast } from "@/utils/toast"
import deleteAgentHistory from "@/mutations/agent/settings/deleteAgentHistory"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import CredentialSelector from "./credential-selector"

export default function AgentDangerZoneForm() {
  return (
    <div className="flex flex-col gap-6 pb-8">
      <h2 className="text-lg font-medium">Danger zone</h2>

      <CredentialSelector />

      <div className="flex flex-col gap-4">
        {/* Danger Zone Actions */}

        <div className="flex flex-col gap-4">
          <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="bg-destructive/10 text-destructive mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full sm:mt-0">
                  <Trash2Icon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-destructive font-medium">Clear Persona Memories</h4>
                  <p className="text-muted-foreground text-sm">
                    This will reset any feedback you have provided, remove memories of all tweets it
                    has seen, and make it forget about any actions it has taken.
                  </p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="mt-2 w-full gap-2 sm:mt-0 sm:w-auto">
                    Delete
                    <ChevronDownIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DeleteAgentHistoryDropdownItem />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="bg-destructive/20 text-destructive mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full sm:mt-0">
                  <Trash2Icon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-destructive font-medium">Delete Persona</h4>
                  <p className="text-muted-foreground text-sm">
                    This option permanently deletes the persona and all data. This action is
                    irreversible.
                  </p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="mt-2 w-full gap-2 sm:mt-0 sm:w-auto">
                    Delete
                    <ChevronDownIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DeleteAgentDropdownItem />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const DeleteAgentHistoryDropdownItem = () => {
  const { agentData } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)

  const handleDeleteHistory = async () => {
    setIsLoading(true)
    const { error } = await deleteAgentHistory(agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "History deleted",
      })
      window.location.reload()
    }
    setIsLoading(false)
  }

  return (
    <DropdownMenuItem
      onClick={handleDeleteHistory}
      disabled={isLoading}
      className="text-destructive focus:text-destructive"
    >
      <Trash2Icon className="h-4 w-4" />
      {isLoading ? "Deleting..." : "Delete History"}
    </DropdownMenuItem>
  )
}

const DeleteAgentDropdownItem = () => {
  const { agentData } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleDeleteAgent = async () => {
    setIsLoading(true)
    const { error } = await deleteAgent(agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: error,
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Agent deleted",
      })
      router.push("/dashboard/agents")
    }
    setIsLoading(false)
  }
  return (
    <DropdownMenuItem
      onClick={handleDeleteAgent}
      disabled={isLoading}
      className="text-destructive focus:text-destructive"
    >
      <Trash2Icon className="mr-2 h-4 w-4" />
      {isLoading ? "Deleting..." : "Delete Agent"}
    </DropdownMenuItem>
  )
}
