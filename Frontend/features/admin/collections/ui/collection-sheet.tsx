"use client"

import { Button } from "@/components/ui/button"
import { useCollection } from "@/context/admin/collection-provider"
import { X } from "lucide-react"
import AgentSheet from "../sheets/agent-sheet"
import CharacterSheet from "../sheets/character-sheet"
import ProcessSheet from "../sheets/process-sheet"
import UserSheet from "../sheets/user-sheet"

export default function CollectionSheet() {
  const { activeCollection, showSheet, activeSheet, closeSheet } =
    useCollection()

  const collectionTitle = {
    "user-collection": "User",
    "character-collection": "Character",
    "agent-collection": "Agent",
    "process-collection": "Process",
  }[activeCollection]

  if (!showSheet) {
    return null
  }

  return (
    <div
      className="fixed top-0 left-0 z-50 h-screen w-screen bg-black/50"
      onClick={closeSheet}
    >
      <div className="relative h-full w-full">
        <div
          className="absolute top-0 right-0 m-3 h-[calc(100vh-1.5rem)] w-[400px] rounded-md bg-white"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-gray-200 p-3">
            <h1 className="text-md font-medium">{collectionTitle} Sheet</h1>
            <Button variant="outline" size="icon-sm" onClick={closeSheet}>
              <X />
            </Button>
          </div>
          {activeSheet === "user-collection" && <UserSheet />}
          {activeSheet === "process-collection" && <ProcessSheet />}
          {activeSheet === "character-collection" && <CharacterSheet />}
          {activeSheet === "agent-collection" && <AgentSheet />}
        </div>
      </div>
    </div>
  )
}
