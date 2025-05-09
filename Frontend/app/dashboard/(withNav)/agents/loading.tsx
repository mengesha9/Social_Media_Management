import { AgentsPageSkeleton } from "@/features/agents-page/agents-page"
import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import React from "react"

export default function loading() {
  return (
    <div className="flex flex-col">
      <h1 className="my-5 flex items-center gap-2 text-2xl font-medium">
        Agents
      </h1>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <AgentsPageSkeleton />
        </div>
        <div className="sticky top-2 flex h-[calc(100vh_-_16px)] w-46 flex-shrink-0 flex-col gap-3 max-md:hidden lg:w-56 xl:w-75">
          <BuildAgentDropdown />
        </div>
      </div>
    </div>
  )
}
