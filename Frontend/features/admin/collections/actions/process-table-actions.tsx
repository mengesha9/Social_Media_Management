"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ProcessCollectionItem,
  useCollection,
} from "@/context/admin/collection-provider"
import { updateUserPendingAccess } from "@/mutations/admin/process/updateUserPendingAccess"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

export default function ProcessTableActions({
  item,
}: {
  item: ProcessCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet, setProcessSheet } = useCollection()

  const openUserSheet = () => {
    openSheet("process-collection")
    setProcessSheet(item)
  }

  const startCuration = async () => {
    const { success, error } = await updateUserPendingAccess(item.userId, 5)

    console.log(success, error)

    if (success) {
      toast.success("Curation started successfully")
    } else {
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
        <DropdownMenuItem onClick={startCuration}>
          Start Curation
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
