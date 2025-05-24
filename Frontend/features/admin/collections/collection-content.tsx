"use client"

import { useCollection } from "@/context/admin/collection-provider"
import { fetchCollections } from "@/mutations/admin/collections/new/fetchCollections"
import { useEffect, useState } from "react"
import CollectionSheet from "./ui/collection-sheet"
import { CollectionTable } from "./ui/collection-table"

export default function CollectionContent() {
  const { activeCollection, collections, setCollections } = useCollection()
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    setIsLoading(true)
    fetchCollections().then(({ data, error }) => {
      if (error) {
        console.error(error)
      }
      console.log("Collections: ", data)
      setCollections({
        "user-collection": data.users,
        "process-collection": data.processes,
        "character-collection": data.characters,
        "agent-collection": data.agents,
      })
      setIsLoading(false)
    })
  }, [activeCollection, setCollections])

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
