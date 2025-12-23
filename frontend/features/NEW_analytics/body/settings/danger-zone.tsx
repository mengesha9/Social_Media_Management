import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import deleteAgent from "@/mutations/agent/settings/deleteAgent"
import deleteAgentHistory from "@/mutations/agent/settings/deleteAgentHistory"
import { adjustSubscriptionMetadata } from "@/mutations/flowglad/adjustSubscription"
import { SubscriptionAdjustment } from "@/types/flowglad"
import { toast } from "@/utils/toast"
import { useBilling } from "@flowglad/react"
import { ChevronDownIcon, Trash2Icon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { useSettingsAccess } from "../../hooks/useSettingsAccess"
import CredentialSelector from "./credential-selector"

export default function AgentDangerZoneForm() {
  const { canEdit, disabledReason } = useSettingsAccess()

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
                <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-700 sm:mt-0 dark:bg-orange-900/30 dark:text-orange-400">
                  <Trash2Icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                    Clear Persona Memories
                  </h4>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    This will reset any feedback you have provided, remove memories of all tweets it
                    has seen, and make it forget about any actions it has taken.
                  </p>
                </div>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!canEdit}
                          className="mt-2 w-full gap-2 border-orange-300 hover:border-orange-400 hover:bg-orange-50 sm:mt-0 sm:w-auto dark:border-orange-800 dark:hover:border-orange-700 dark:hover:bg-orange-950/30"
                        >
                          Delete
                          <ChevronDownIcon className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DeleteAgentHistoryDropdownItem />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </span>
                </TooltipTrigger>
                {!canEdit && (
                  <TooltipContent variant="outline">
                    <p>{disabledReason}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </div>
          </div>

          <div className="rounded-lg border border-red-200 bg-gradient-to-r from-red-50 to-rose-50 p-5 dark:border-red-900/50 dark:from-red-950/20 dark:to-rose-950/20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 sm:mt-0 dark:bg-red-900/30 dark:text-red-400">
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
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!canEdit}
                          className="mt-2 w-full gap-2 border-red-300 hover:border-red-400 hover:bg-red-50 sm:mt-0 sm:w-auto dark:border-red-800 dark:hover:border-red-700 dark:hover:bg-red-950/30"
                        >
                          Delete
                          <ChevronDownIcon className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DeleteAgentDropdownItem />
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </span>
                </TooltipTrigger>
                {!canEdit && (
                  <TooltipContent variant="outline">
                    <p>{disabledReason}</p>
                  </TooltipContent>
                )}
              </Tooltip>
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
              This will reset any feedback you have provided, remove memories of all tweets it has
              seen, and make it forget about any actions it has taken. This action cannot be undone.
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
  const { currentSubscriptions } = useBilling()

  const handleDeleteAgent = async () => {
    setIsLoading(true)
    try {
      const { error } = await deleteAgent(agentData.id)
      if (error) {
        toast({
          title: "Error",
          description: error,
          variant: "destructive",
        })
      } else {
        if (process.env.USE_FLOWGLAD === "true") {
          // Update Flowglad subscription metadata
          console.log("about to update flowglad sub metadata in danger-zone")
          let usingSlot = 0 // agency plans have 3 slots total
          const subscriptionToUpdate = currentSubscriptions?.find((subscription) => {
            if (
              subscription.subscriptionItems?.some(
                (item) => !item.expiredAt && item.metadata?.agentId === agentData.id,
              )
            ) {
              console.log("[delete agent dropdown item] using slot 0")
              usingSlot = 0
              return true
            } else if (
              subscription.subscriptionItems?.some(
                (item) => !item.expiredAt && item.metadata?.agentId1 === agentData.id,
              )
            ) {
              console.log("[delete agent dropdown item] using slot 1")
              usingSlot = 1
              return true
            } else if (
              subscription.subscriptionItems?.some(
                (item) => !item.expiredAt && item.metadata?.agentId2 === agentData.id,
              )
            ) {
              console.log("[delete agent dropdown item] using slot 2")
              usingSlot = 2
              return true
            }
            return false
          })
          console.log("[delete agent dropdown item] currentSubscriptions", currentSubscriptions)
          console.log("[delete agent dropdown item] subscriptionToUpdate", subscriptionToUpdate)
          if (!subscriptionToUpdate) {
            toast({
              title: "Agent deleted",
              description: "Agent deleted successfully (Flowglad subscription not found)",
            })
            router.push("/dashboard/agents")
            return
          }
          const subscriptionItem = subscriptionToUpdate?.subscriptionItems?.find(
            (item) =>
              !item.expiredAt &&
              (item.metadata?.agentId === agentData.id ||
                item.metadata?.agentId1 === agentData.id ||
                item.metadata?.agentId2 === agentData.id),
          )
          console.log("[delete agent dropdown item] subscriptionItem", subscriptionItem)
          if (!subscriptionItem) {
            toast({
              title: "Agent deleted",
              description: "Agent deleted successfully (Flowglad subscription item not found)",
            })
            router.push("/dashboard/agents")
            return
          }
          const adjustment: SubscriptionAdjustment = {
            timing: "immediately",
            newSubscriptionItems: subscriptionToUpdate
              ? [
                  {
                    subscriptionId: subscriptionToUpdate.id,
                    priceId: subscriptionItem?.priceId ?? "",
                    quantity: subscriptionItem?.quantity ?? 1,
                    unitPrice: subscriptionItem?.unitPrice ?? 0,
                    addedDate: subscriptionItem?.addedDate ?? Date.now(),
                    type: "static",
                    name: subscriptionItem?.name ?? "",
                    metadata: {
                      ...(subscriptionItem?.metadata ?? {}),
                      ...(usingSlot === 0 ? { deleted: true } : {}),
                      ...(usingSlot === 1 ? { deleted1: true } : {}),
                      ...(usingSlot === 2 ? { deleted2: true } : {}),
                    },
                  },
                ]
              : [],
            prorateCurrentBillingPeriod: false,
          }
          console.log("delete adjustment", adjustment)
          if (subscriptionToUpdate) {
            await adjustSubscriptionMetadata(subscriptionToUpdate.id, adjustment)
          }
        }

        toast({
          title: "Success",
          description: "Agent deleted",
        })
        router.push("/dashboard/agents")
      }
    } finally {
      setIsLoading(false)
      setShowModal(false)
    }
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
              Are you sure you want to delete <strong>{agentData.name}</strong>? This will
              permanently delete the persona and all associated data including memories, logs, and
              settings. This action cannot be undone.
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
