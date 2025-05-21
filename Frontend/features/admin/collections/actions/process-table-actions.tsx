"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  OnboardingProcessItem,
  useCollection,
} from "@/context/admin/collection-provider"
import { EllipsisVertical } from "lucide-react"
import { useState } from "react"

export default function ProcessTableActions({
  id,
  item,
}: {
  id: string
  item: OnboardingProcessItem
}) {
  const [isOpen, setIsOpen] = useState(false)
  const { setProcessSheet } = useCollection()

  const openUserSheet = () => {
    console.log("Opening user sheet (id: ", id, ")")

    setIsOpen(true)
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
