import React from "react"
import { useRouter } from "next/navigation"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { EllipsisHorizontalIcon } from "@heroicons/react/24/outline"

interface TemplateOptionsProps {
  id: string
}

const TemplateOptions = ({ id }: TemplateOptionsProps) => {
  const router = useRouter()

  const handleClone = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    router.push(
      `/dashboard/ai-agents/newBuild?formStep=2&buildStep=0&templateId=${id}`
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 w-8 p-0">
          <EllipsisHorizontalIcon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleClone}>
          Clone template
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default TemplateOptions
