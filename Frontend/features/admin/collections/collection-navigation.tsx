"use client"

import {
    CollectionSlug,
    useCollection,
} from "@/context/admin/collection-provider"
import { User } from "lucide-react"

type Collection = {
  name: string
  description: string
  icon: React.ElementType
  slug: CollectionSlug
}

const collections: Collection[] = [
  {
    name: "User Collection",
    description:
      "A collection of users who have been added to the Squib platform.",
    icon: User,
    slug: "user-collection",
  },
  {
    name: "Process Collection",
    description:
      "A collection of users who have been added to the Squib platform.",
    icon: User,
    slug: "processing-collection",
  },
  {
    name: "Character Collection",
    description:
      "A collection of characters that have been added to the Squib platform.",
    icon: User,
    slug: "character-collection",
  },
  {
    name: "Agent Collection",
    description:
      "A collection of agents that have been added to the Squib platform.",
    icon: User,
    slug: "agent-collection",
  },
]

export default function CollectionNavigation() {
  const { activeCollection, setActiveCollection } = useCollection()

  return (
    <div className="grid grid-cols-4 gap-4">
      {collections.map((collection, index) => (
        <button
          key={index}
          className={`cursor-pointer flex flex-col gap-4 rounded-md border p-4 hover:shadow-sm ${
            activeCollection === collection.slug
              ? "border-gray-300 shadow-sm"
              : "border-gray-200"
          }`}
          onClick={() => setActiveCollection(collection.slug)}
        >
          <div className="flex w-fit items-center gap-2 rounded-md border border-gray-200 p-2">
            <User />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <h3 className="text-lg font-medium">{collection.name}</h3>
            <p className="text-sm text-gray-500">{collection.description}</p>
          </div>
        </button>
      ))}
    </div>
  )
}
