"use client"

import { updateCharacter } from "@/mutations/agent/updateCharacter"
import { AgentCollectionItem } from "@/types/collection"
import { toast } from "@/utils/toast"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react"

type Character = InferSelectModel<typeof charactersTable>

type CharacterField = keyof Character

interface CharacterContextType {
  characterData: Character
  hasChanges: boolean
  updateField: <K extends CharacterField>(field: K, value: Character[K]) => void
  updateStyleField: (
    styleType: "all" | "chat" | "post",
    items: string[]
  ) => void
  saveAllChanges: () => Promise<void>
  resetChanges: () => void
  agents: AgentCollectionItem[]
}

const CharacterContext = createContext<CharacterContextType | undefined>(
  undefined
)

export function useCharacter() {
  const context = useContext(CharacterContext)
  if (!context) {
    throw new Error("useCharacter must be used within a CharacterProvider")
  }
  return context
}

interface CharacterProviderProps {
  character: Character
  children: React.ReactNode
  agents: AgentCollectionItem[]
}

export function CharacterProvider({
  character,
  children,
  agents: initialAgents,
}: CharacterProviderProps) {
  const [agents] = useState<AgentCollectionItem[]>(initialAgents || [])
  const [characterData, setCharacterData] = useState<Character>(character)
  const [originalData] = useState<Character>(character)
  const [hasChanges, setHasChanges] = useState(false)

  // Check if data has changed
  const checkForChanges = useCallback(
    (newData: Character) => {
      const hasChanged =
        JSON.stringify(newData) !== JSON.stringify(originalData)
      setHasChanges(hasChanged)
    },
    [originalData]
  )

  // Dynamic update function for any field
  const updateField = useCallback(
    <K extends CharacterField>(field: K, value: Character[K]) => {
      setCharacterData((prev) => {
        const updated = { ...prev, [field]: value }
        checkForChanges(updated)
        return updated
      })
    },
    [checkForChanges]
  )

  // Special handler for style fields
  const updateStyleField = useCallback(
    (styleType: "all" | "chat" | "post", items: string[]) => {
      setCharacterData((prev) => {
        const updated = {
          ...prev,
          style: {
            ...(prev.style || {}),
            [styleType]: items,
          },
        }
        checkForChanges(updated)
        return updated
      })
    },
    [checkForChanges]
  )

  const saveAllChanges = useCallback(async () => {
    try {
      console.log("Saving character data:", characterData)

      const { error } = await updateCharacter(characterData.id, {
        name: characterData.name,
        username: characterData.username,
        websites: characterData.websites,
        system: characterData.system,
        bio: characterData.bio,
        lore: characterData.lore,
        adjectives: characterData.adjectives,
        knowledge: characterData.knowledge,
        postExamples: characterData.postExamples,
        topics: characterData.topics,
        messageExamples: characterData.messageExamples,
        style: characterData.style,
      })

      if (error) {
        toast({
          title: "Failed to save changes",
          description: error,
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Character data saved",
        description: "Your changes have been saved successfully",
        variant: "success",
      })

      // After successful save, reset hasChanges
      setHasChanges(false)
    } catch (error) {
      console.error("Failed to save character data:", error)
      toast({
        title: "Failed to save changes",
        description: "An error occurred while saving your changes",
        variant: "destructive",
      })
    }
  }, [characterData])

  const resetChanges = useCallback(() => {
    setCharacterData(originalData)
    setHasChanges(false)
  }, [originalData])

  // Memoize the context value to prevent unnecessary re-renders
  const contextValue = useMemo<CharacterContextType>(
    () => ({
      characterData,
      hasChanges,
      updateField,
      updateStyleField,
      saveAllChanges,
      resetChanges,
      agents,
    }),
    [
      characterData,
      hasChanges,
      updateField,
      updateStyleField,
      saveAllChanges,
      resetChanges,
      agents,
    ]
  )

  return (
    <CharacterContext.Provider value={contextValue}>
      {children}
    </CharacterContext.Provider>
  )
}
