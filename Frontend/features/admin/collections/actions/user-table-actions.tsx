"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCollection } from "@/context/admin/collection-provider"
import { createProcess } from "@/mutations/admin/collections/createProcess"
import { UserCollectionItem } from "@/types/collection"
import { toast } from "@/utils/toast"
import { EllipsisVertical, Eye, PenIcon } from "lucide-react"
import { useState } from "react"

export default function UserTableActions({
  item,
}: {
  item: UserCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet } = useCollection()

  const openUserSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: "user-collection",
    })
  }

  const handleCreateProcess = async ({
    displayBusinessInterest,
  }: {
    displayBusinessInterest: boolean
  }) => {
    const { success, error } = await createProcess({
      email: item.email,
      displayBusinessInterest,
    })

    if (success) {
      toast({
        title: "Process created successfully",
        description: "The process has been created successfully",
      })
    } else {
      toast({
        title: "Error",
        description: error,
      })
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
          <Eye className="h-4 w-4" />
        </DropdownMenuItem>
        <CreateProcessButton
          handleCreateProcess={handleCreateProcess}
          className="flex items-center justify-between gap-2"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CreateProcessButton({
  handleCreateProcess,
  className,
}: {
  className?: string
  handleCreateProcess: ({
    displayBusinessInterest,
  }: {
    displayBusinessInterest: boolean
  }) => Promise<void>
}) {
  const [isOpen, setIsOpen] = useState(false)

  const handleOpenDialog = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsOpen(true)
  }

  return (
    <DropdownMenuItem className={className}>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <div
            className="flex w-full items-center justify-between gap-2"
            onClick={handleOpenDialog}
          >
            Create Process
            <PenIcon className="h-4 w-4" />
          </div>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Process</DialogTitle>
            <DialogDescription>
              Would you like this user to see the business interest section of
              their process?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-4">
            <Button
              variant="outline"
              onClick={() => {
                handleCreateProcess({ displayBusinessInterest: false })
                setIsOpen(false)
              }}
            >
              No
            </Button>
            <Button
              onClick={() => {
                handleCreateProcess({ displayBusinessInterest: true })
                setIsOpen(false)
              }}
            >
              Yes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </DropdownMenuItem>
  )
}
