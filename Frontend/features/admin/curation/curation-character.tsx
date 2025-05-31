"use client"

import { Button } from "@/components/ui/button"
import { CharacterProvider, useCharacter } from "@/context/admin/character-provider"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import CharacterCurationTabs from "./ui/character-curation-tabs"

type Character = InferSelectModel<typeof charactersTable>

interface CurationCharacterProps {
  character: Character
}

// Inner component that uses the context
function CurationCharacterContent() {
  const {
    characterData,
    hasChanges,
    saveAllChanges,
  } = useCharacter()

  return (
    <div className="w-full space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-2">
            <div className="text-xs text-gray-400 space-y-1">
              <p><span className="font-medium">Character ID:</span> {characterData.id}</p>
              <p><span className="font-medium">User ID:</span> {characterData.userId}</p>
            </div>
          </div>
          {hasChanges && (
            <Button 
              onClick={saveAllChanges} 
              className="bg-green-600 hover:bg-green-700"
            >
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
export default function CurationCharacter({ character }: CurationCharacterProps) {
  return (
    <CharacterProvider character={character}>
      <CurationCharacterContent />
    </CharacterProvider>
  )
}
