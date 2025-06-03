"use client"

import { Button } from "@/components/ui/button"
import {
  CharacterProvider,
  useCharacter,
} from "@/context/admin/character-provider"
import { AgentCollectionItem } from "@/types/collection"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { SaveIcon } from "lucide-react"
import CharacterCurationTabs from "./ui/character-curation-tabs"

type Character = InferSelectModel<typeof charactersTable>

interface CurationCharacterProps {
  character: Character
  agents: AgentCollectionItem[]
}

// Inner component that uses the context
function CurationCharacterContent() {
  const { characterData, hasChanges, saveAllChanges } = useCharacter()

  return (
    <div className="w-full space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="space-y-2">
            <div className="space-y-1 text-xs text-gray-400">
              <p>
                <span className="font-medium">Character ID:</span>{" "}
                {characterData.id}
              </p>
              <p>
                <span className="font-medium">User ID:</span>{" "}
                {characterData.userId}
              </p>
            </div>
          </div>
          {hasChanges && (
            <Button onClick={saveAllChanges} variant="outline">
              <SaveIcon className="h-4 w-4" />
              Save Changes
            </Button>
          )}
        </div>
        <CharacterCurationTabs />
      </motion.div>
    </div>
  )
}

// Main component that provides the context
export default function CurationCharacter({
  character,
  agents,
}: CurationCharacterProps) {
  return (
    <CharacterProvider character={character} agents={agents}>
      <CurationCharacterContent />
    </CharacterProvider>
  )
}
