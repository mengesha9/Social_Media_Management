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
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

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

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={openUserSheet}>View</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
