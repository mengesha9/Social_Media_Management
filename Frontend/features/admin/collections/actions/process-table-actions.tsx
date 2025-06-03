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
import { resendPassword as resendPasswordMutation } from "@/mutations/admin/collections/resendPassword"

import { ProcessCollectionItem } from "@/types/collection"
import { toast } from "@/utils/toast"
import {
  EllipsisVertical,
  EyeIcon,
  Loader2,
  MailIcon,
  TrashIcon
} from "lucide-react"
import { useState } from "react"

export default function ProcessTableActions({
  item,
}: {
  item: ProcessCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet } = useCollection()
  const [isResendingPassword, setIsResendingPassword] = useState(false)

  const openUserSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: "process-collection",
    })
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
