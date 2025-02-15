import { buttonVariants } from "@/components/ui/button"
import { Agent } from "@/lib/types/dbFetches"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import React from "react"

const AgentActions = ({ agent }: { agent: Agent }) => {
  return (
    <div className="flex flex-row gap-2">
      <Link
        href={`/dashboard/ai-agents/newModify/${agent.id}`}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <span>Modify</span>
      </Link>
      <Link
        href={`/dashboard/ai-agents/analytics/${agent.id}`}
        className={buttonVariants({ size: "sm", variant: "outline-primary" })}
      >
        <span>Use agent</span>
        <ArrowRightIcon className="w-4 h-4" />
      </Link>
    </div>
  )
}

export default AgentActions
