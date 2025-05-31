"use client"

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
}

export function CharacterProvider({
  character,
  children,
}: CharacterProviderProps) {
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
      // TODO: Implement actual API call to save character data
      console.log("Saving character data:", characterData)

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000))

      toast({
        title: "Character data saved",
        description: "Your changes have been saved",
        variant: "success",
      })

      // After successful save, update the original data and reset hasChanges
      setHasChanges(false)
      // In a real implementation, you might want to update originalData here
      // setOriginalData(characterData)
    } catch (error) {
      console.error("Failed to save character data:", error)
      throw error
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
    }),
    [
      characterData,
      hasChanges,
      updateField,
      updateStyleField,
      saveAllChanges,
      resetChanges,
    ]
  )

  return (
    <CharacterContext.Provider value={contextValue}>
      {children}
    </CharacterContext.Provider>
  )
}
