"use client"

import { useRouter, usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import MenuIcon from "@/components/agents/new-build/ui/menu/menu-icon"
import { StepNumber } from "@/hooks/agents/enums"

type MenuItemProps = {
  icon: string
  title: string
  description: string
  isActive: boolean
  step: number
  templateId?: string
  agentId?: string
  showHighlight?: boolean
}

export default function MenuItem({
  icon,
  title,
  description,
  isActive,
  step,
  templateId,
  agentId,
  showHighlight,
}: MenuItemProps) {
  const router = useRouter()
  const pathname = usePathname()

  const handleClick = () => {
    router.push(
      `${pathname}?step=${step}${templateId ? `&templateId=${templateId}` : ""}${agentId ? `&agentId=${agentId}` : ""}`
    )
  }

  if (step === StepNumber.COMPLETE && !isActive) {
    return null
  }

  return (
    <button
      className={cn(
        "group flex gap-3 p-2 rounded-md border border-transparent cursor-pointer hover:bg-gray-100 hover:border-gray-200 transition-all duration-300 focus-visible:outline-none focus-visible:border-gray-500",
        isActive && "bg-gray-100 border-gray-200"
      )}
      onClick={handleClick}
    >
      <MenuIcon icon={icon} isActive={isActive} showHighlight={showHighlight} />
      <div className="flex flex-col gap-0 text-left">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
    </button>
  )
}
