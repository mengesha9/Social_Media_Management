"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCollection } from "@/context/admin/collection-provider"
import { AgentCollectionItem } from "@/types/collection"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function AgentTableActions({
  item,
}: {
  item: AgentCollectionItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { openSheet } = useCollection()

  const openAgentSheet = () => {
    openSheet({
      data: item,
      open: true,
      slug: "agent-collection",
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
        <DropdownMenuItem onClick={openAgentSheet}>View</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
