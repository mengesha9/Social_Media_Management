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
import { EllipsisVertical, Eye } from "lucide-react"
import { useState } from "react"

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

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={openUserSheet}
          className="flex items-center gap-2"
        >
          <Eye className="h-4 w-4" />
          View
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
