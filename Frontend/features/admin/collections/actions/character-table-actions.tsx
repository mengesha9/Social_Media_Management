"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCollection } from "@/context/admin/collection-provider"
import { CharacterCollectionItem } from "@/types/collection"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function CharacterTableActions({
  item,
}: {
  item: CharacterCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet } = useCollection()

  const openCharacterSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: "character-collection",
    })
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
