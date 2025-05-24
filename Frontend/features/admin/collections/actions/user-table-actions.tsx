"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  useCollection,
  UserCollectionItem,
} from "@/context/admin/collection-provider"
import { createUserProcess } from "@/mutations/admin/collections/createUserProcess"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

export default function UserTableActions({
  item,
}: {
  item: UserCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet, setUserSheet } = useCollection()

  const openUserSheet = () => {
    openSheet("user-collection")
    setUserSheet(item)
  }

  const createProcess = async () => {
    const { success, error } = await createUserProcess(item.id)

    if (success) {
      toast.success("Process created successfully")
    } else {
      console.error(error)
      toast.error(error)
    }
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={openUserSheet}>View</DropdownMenuItem>
        <DropdownMenuItem onClick={createProcess}>
          Create Process
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
