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
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import CredentialSelector from "./credential-selector"

export default function AgentDangerZoneForm() {
  return (
    <div className="flex flex-col gap-6 pb-8">
      <CredentialSelector />
      <h2 className="text-lg font-medium">Danger zone</h2>


      <div className="flex flex-col gap-4">
        {/* Danger Zone Actions */}

        <div className="flex flex-col gap-4">
          <div className="rounded-lg border border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 p-5 dark:border-orange-900/50 dark:from-orange-950/20 dark:to-amber-950/20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 sm:mt-0">
                  <Trash2Icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-gray-100">Clear Persona Memories</h4>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    This will reset any feedback you have provided, remove memories of all tweets it
                    has seen, and make it forget about any actions it has taken.
                  </p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-2 w-full gap-2 border-orange-300 hover:border-orange-400 hover:bg-orange-50 dark:border-orange-800 dark:hover:border-orange-700 dark:hover:bg-orange-950/30 sm:mt-0 sm:w-auto"
                  >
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

          <div className="rounded-lg border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 p-5 dark:border-red-900/50 dark:from-red-950/20 dark:to-rose-950/20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 sm:mt-0">
                  <Trash2Icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-gray-100">Delete Persona</h4>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    This option permanently deletes the persona and all data. This action is
                    irreversible.
                  </p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-2 w-full gap-2 border-red-300 hover:border-red-400 hover:bg-red-50 dark:border-red-800 dark:hover:border-red-700 dark:hover:bg-red-950/30 sm:mt-0 sm:w-auto"
                  >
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
  const [showModal, setShowModal] = useState(false)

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
    setShowModal(false)
  }

  return (
    <>
      <DropdownMenuItem
        onClick={(e) => {
          e.preventDefault()
          setShowModal(true)
        }}
        onSelect={(e) => {
          e.preventDefault()
          setShowModal(true)
        }}
        className="text-destructive focus:text-destructive"
      >
        <Trash2Icon className="h-4 w-4" />
        Delete History
      </DropdownMenuItem>

      <AlertDialog open={showModal} onOpenChange={setShowModal}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Persona Memories</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to clear all memories for <strong>{agentData.name}</strong>? 
              This will reset any feedback you have provided, remove memories of all tweets it has seen, 
              and make it forget about any actions it has taken. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
            <AlertDialogCancel disabled={isLoading} className="w-full sm:w-auto">
              Cancel
            </AlertDialogCancel>
            <Button 
              variant="destructive" 
              onClick={handleDeleteHistory}
              disabled={isLoading}
              className="w-full sm:w-auto"
            >
              {isLoading ? "Deleting..." : "Clear Memories"}
              <Trash2Icon className="ml-2 h-4 w-4" />
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

const DeleteAgentDropdownItem = () => {
  const { agentData } = useAgentAnalytics()
  const [isLoading, setIsLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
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
    setShowModal(false)
  }
  
  return (
    <>
      <DropdownMenuItem
        onClick={(e) => {
          e.preventDefault()
          setShowModal(true)
        }}
        onSelect={(e) => {
          e.preventDefault()
          setShowModal(true)
        }}
        className="text-destructive focus:text-destructive"
      >
        <Trash2Icon className="mr-2 h-4 w-4" />
        Delete Agent
      </DropdownMenuItem>

      <AlertDialog open={showModal} onOpenChange={setShowModal}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Persona</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{agentData.name}</strong>? 
              This will permanently delete the persona and all associated data including memories, 
              logs, and settings. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
            <AlertDialogCancel disabled={isLoading} className="w-full sm:w-auto">
              Cancel
            </AlertDialogCancel>
            <Button 
              variant="destructive" 
              onClick={handleDeleteAgent}
              disabled={isLoading}
              className="w-full sm:w-auto"
            >
              {isLoading ? "Deleting..." : "Delete Persona"}
              <Trash2Icon className="ml-2 h-4 w-4" />
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
