"use client"

import {
    AgentCollectionItem,
    CharacterCollectionItem,
    OnboardingProcessItem,
    useCollection,
} from "@/context/admin/collection-provider"
import { fetchAllUsers } from "@/mutations/admin/collections/fetchUsers"
import { useEffect, useState } from "react"
import CollectionSheet from "./ui/collection-sheet"
import { CollectionTable } from "./ui/collection-table"

const processCollection: OnboardingProcessItem[] = [
  {
    id: "1",
    userId: "1",
    agentId: "1",
    step: "processing",
    isRegistered: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    userId: "2",
    agentId: "2",
    step: "processing",
    isRegistered: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "3",
    userId: "3",
    agentId: "3",
    step: "processing",
    isRegistered: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
]

const characterCollection: CharacterCollectionItem[] = [
  {
    id: "1",
    adjectives: ["adjectives"],
    bio: ["bio"],
    knowledge: ["knowledge"],
    lore: ["lore"],
    generalStyle: ["generalStyle"],
    chatStyle: ["chatStyle"],
    postStyle: ["postStyle"],
    topics: ["topics"],
    postExamples: ["postExamples"],
    plugins: ["plugins"],
    messageExamples: [
      {
        user: "user",
        content: { text: "content" },
      },
    ],
    systemPrompt: "systemPrompt",
  },
]

const agentCollection: AgentCollectionItem[] = [
  {
    id: "1",
    name: "agent",
    createdAt: new Date(),
    userId: "1",
    clients: ["twitter"],
    modelProvider: "openai",
    voiceModel: "eleven_labs",
    characterId: "1",
    updatedAt: new Date(),
  },
]

export default function CollectionContent() {
  const { activeCollection, collections, setCollections } = useCollection()
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (activeCollection === "user-collection") {
      setIsLoading(true)
      fetchAllUsers().then(({ data, error }) => {
        if (error) {
          console.error(error)
        }
        console.log("Users: ", data)
        setCollections({
          ...collections,
          "user-collection": data,
        })
        setIsLoading(false)
      })
    } else if (activeCollection === "processing-collection") {
      setIsLoading(true)
      setCollections({
        ...collections,
        "processing-collection": processCollection,
      })
      setIsLoading(false)
    } else if (activeCollection === "character-collection") {
      setIsLoading(true)
      setCollections({
        ...collections,
        "character-collection": characterCollection,
      })
      setIsLoading(false)
    } else if (activeCollection === "agent-collection") {
      setIsLoading(true)
      setCollections({
        ...collections,
        "agent-collection": agentCollection,
      })
      setIsLoading(false)
    }
  }, [activeCollection])

  return (
    <>
      <div className="flex flex-col gap-2">
        {isLoading ? (
          <div>Loading...</div>
        ) : (
          <CollectionTable
            collections={collections}
            activeCollection={activeCollection}
          />
        )}
      </div>
      <CollectionSheet />
    </>
  )
}
