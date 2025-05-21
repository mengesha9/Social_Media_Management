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
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function UserTableActions({
  id,
  item,
}: {
  id: string
  item: UserCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { setUserSheet } = useCollection()

  const openUserSheet = () => {
    console.log("Opening user sheet (id: ", id, ")")

    setIsOpen(true)
    setUserSheet(item as UserCollectionItem)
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
