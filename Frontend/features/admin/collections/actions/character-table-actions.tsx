"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CharacterCollectionItem } from "@/types/collection"
import { EllipsisVertical, EyeIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function CharacterTableActions({
  item,
}: {
  item: CharacterCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const router = useRouter()

  const openCurationRoute = () => {
    router.push(`/dashboard/admin/collection/character/${item.id}`)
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
          onClick={openCurationRoute}
          className="flex items-center justify-between gap-2"
        >
          View
          <EyeIcon className="h-4 w-4" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
