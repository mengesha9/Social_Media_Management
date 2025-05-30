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
import { EllipsisVertical, EyeIcon, HammerIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function CharacterTableActions({
  item,
}: {
  item: CharacterCollectionItem
}) {
  const { openSheet } = useCollection()
  const [isOpen, setIsOpen] = useState(false)
  const router = useRouter()

  const openCurationRoute = () => {
    router.push(`/dashboard/admin/generate/${item.id}`)
  }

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
        <DropdownMenuItem
          onClick={openCharacterSheet}
          className="flex items-center justify-between gap-2"
        >
          View
          <EyeIcon className="h-4 w-4" />
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={openCurationRoute}
          className="flex items-center justify-between gap-2"
        >
          Curate
          <HammerIcon className="h-4 w-4" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
