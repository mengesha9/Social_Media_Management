"use client"

import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    AgentCollectionItem,
    useCollection,
} from "@/context/admin/collection-provider"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function AgentTableActions({
  id,
  item,
}: {
  id: string
  item: AgentCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { setAgentSheet } = useCollection()

  const openCharacterSheet = () => {
    console.log("Opening agent sheet (id: ", id, ")")

    setIsOpen(true)
    setAgentSheet(item)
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
