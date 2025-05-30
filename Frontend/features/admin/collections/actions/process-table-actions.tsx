"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCollection } from "@/context/admin/collection-provider"
import { deleteProcess as deleteProcessMutation } from "@/mutations/admin/collections/deleteProcess"
import { getUserPendingAccess } from "@/mutations/admin/collections/getUserPendingAccess"
import { resendPassword as resendPasswordMutation } from "@/mutations/admin/collections/resendPassword"

import { updateUserPendingAccess } from "@/mutations/admin/collections/updateUserPendingAccess"
import { ProcessCollectionItem } from "@/types/collection"
import { toast } from "@/utils/toast"
import { EllipsisVertical, EyeIcon, Loader2, MailIcon, PlayIcon, TrashIcon } from "lucide-react"
import { useEffect, useState } from "react"

export default function ProcessTableActions({
  item,
}: {
  item: ProcessCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet } = useCollection()
  const [pendingAccess, setPendingAccess] = useState<number | null>(null)
  const [isResendingPassword, setIsResendingPassword] = useState(false)

  const openUserSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: "process-collection",
    })
  }

  useEffect(() => {
    const fetchUser = async () => {
      const { data, error } = await getUserPendingAccess(item.userId)

      if (data && !error) {
        setPendingAccess(data)
      }
    }
    fetchUser()
  }, [item.userId])

  const startCuration = async () => {
    const { success, error } = await updateUserPendingAccess(item.userId, 2)

    console.log(success, error)

    if (success) {
      toast({
        title: "Curation started successfully",
        description: "The curation has been started successfully",
      })
    } else {
      toast({
        title: "Error",
        description: error,
      })
    }
  }

  const deleteProcess = async () => {
    if (!item.id) {
      toast({
        title: "Error",
        description: "Invalid process ID",
      })
      return
    }

    if (!item.userId || !item.businessId) {
      toast({
        title: "Error",
        description: "Missing required process information",
      })
      return
    }

    try {
      const { success, error } = await deleteProcessMutation(
        item.id,
        item.userId,
        item.businessId
      )

      if (success) {
        toast({
          title: "Process deleted successfully",
          description: "The process has been deleted successfully",
        })
        // Optionally refresh the page or update the UI
        window.location.reload()
      } else {
        toast({
          title: "Error",
          description: error || "Failed to delete process",
        })
      }
    } catch (err) {
      console.error("Delete process error:", err)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
      })
    }
  }

  const resendPassword = async () => {
    if (!item.userId) {
      toast({
        title: "Error",
        description: "User ID is missing",
        variant: "destructive",
      })
      return
    }

    setIsResendingPassword(true)

    try {
      const { success, error } = await resendPasswordMutation(item.userId)

      if (success) {
        toast({
          title: "Password resent successfully",
          description: "New credentials have been sent to the user's email",
          variant: "success",
        })
      } else {
        toast({
          title: "Error",
          description: error || "Failed to resend password",
          variant: "destructive",
        })
      }
    } catch (err) {
      console.error("Resend password error:", err)
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsResendingPassword(false)
    }
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onClick={openUserSheet}
          className="flex items-center justify-between gap-2"
        >
          View
          <EyeIcon className="h-4 w-4" />
        </DropdownMenuItem>
        {pendingAccess !== 2 && (
          <DropdownMenuItem
            onClick={startCuration}
            className="flex items-center justify-between gap-2"
          >
            Start Curation
            <PlayIcon className="h-4 w-4" />
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={deleteProcess}
          className="flex items-center justify-between gap-2"
        >
          Delete
          <TrashIcon className="h-4 w-4" />
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={resendPassword}
          disabled={isResendingPassword}
          className="flex items-center justify-between gap-2"
        >
          Resend Password
          {isResendingPassword ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <MailIcon className="h-4 w-4" />
          )}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
