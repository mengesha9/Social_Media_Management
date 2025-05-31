"use client"

import { Button } from "@/components/ui/button"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { useState } from "react"
import CharacterCurationTabs from "./ui/character-curation-tabs"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

type Character = InferSelectModel<typeof charactersTable>

interface CurationCharacterProps {
  character: Character
}

export default function CurationCharacter({ character }: CurationCharacterProps) {
  const [characterData, setCharacterData] = useState<Character>(character)
  const [hasChanges, setHasChanges] = useState(false)

  // Handle save functions for each field
  const handleBioSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      bio: items
    })
    setHasChanges(true)
  }

  const handleTopicsSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      topics: items
    })
    setHasChanges(true)
  }

  const handleAdjectivesSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      adjectives: items
    })
    setHasChanges(true)
  }

  const handleLoreSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      lore: items
    })
    setHasChanges(true)
  }

  const handleKnowledgeSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      knowledge: items
    })
    setHasChanges(true)
  }

  const handlePostExamplesSave = (items: string[]) => {
    setCharacterData({
      ...characterData,
      postExamples: items
    })
    setHasChanges(true)
  }

  const handleMessageExamplesSave = (conversations: MessageExample[][]) => {
    setCharacterData({
      ...characterData,
      messageExamples: conversations as unknown as typeof characterData.messageExamples
    })
    setHasChanges(true)
  }

  const handleStyleSave = (type: string) => (items: string[]) => {
    setCharacterData({
      ...characterData,
      style: {
        ...(characterData.style || {}),
        [type]: items
      }
    })
    setHasChanges(true)
  }

  const handleSaveAll = async () => {
    // TODO: Implement actual save to database
    console.log("Saving character data:", characterData)
    setHasChanges(false)
    // You would call your API endpoint here to save the data
  }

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
            <Button onClick={handleSaveAll} className="bg-green-600 hover:bg-green-700">
              Save Changes
            </Button>
          )}
        </div>
        <CharacterCurationTabs
          characterData={characterData}
          onBioSave={handleBioSave}
          onTopicsSave={handleTopicsSave}
          onAdjectivesSave={handleAdjectivesSave}
          onLoreSave={handleLoreSave}
          onKnowledgeSave={handleKnowledgeSave}
          onPostExamplesSave={handlePostExamplesSave}
          onMessageExamplesSave={handleMessageExamplesSave}
          onStyleSave={handleStyleSave}
        />
      </motion.div>
    </div>
  )
}
