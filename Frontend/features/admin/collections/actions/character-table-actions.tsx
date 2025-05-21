"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  CharacterCollectionItem,
  useCollection,
} from "@/context/admin/collection-provider"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function CharacterTableActions({
  id,
  item,
}: {
  id: string
  item: CharacterCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { setCharacterSheet } = useCollection()

  const openCharacterSheet = () => {
    console.log("Opening character sheet (id: ", id, ")")

    setIsOpen(true)
    setCharacterSheet(item)
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={openCharacterSheet}>View</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
