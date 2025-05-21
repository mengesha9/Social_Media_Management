"use client"

import {
    useCollection
} from "@/context/admin/collection-provider"
import { fetchAllAgents } from "@/mutations/admin/collections/fetchAgents"
import { fetchAllCharacters } from "@/mutations/admin/collections/fetchCharacters"
import { fetchAllProcesses } from "@/mutations/admin/collections/fetchProcess"
import { fetchAllUsers } from "@/mutations/admin/collections/fetchUsers"
import { useEffect, useState } from "react"
import CollectionSheet from "./ui/collection-sheet"
import { CollectionTable } from "./ui/collection-table"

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
      fetchAllProcesses().then(({ data, error }) => {
        if (error) {
          console.error(error)
        }
        console.log("Process: ", data)
        setCollections({
          ...collections,
          "processing-collection": data,
        })
        setIsLoading(false)
      })
    } else if (activeCollection === "character-collection") {
      setIsLoading(true)
      fetchAllCharacters().then(({ data, error }) => {
        if (error) {
          console.error(error)
        }
        console.log("Characters: ", data)
        setCollections({
          ...collections,
          "character-collection": data,
        })
        setIsLoading(false)
      })
    } else if (activeCollection === "agent-collection") {
      setIsLoading(true)
      fetchAllAgents().then(({ data, error }) => {
        if (error) {
          console.error(error)
        }
        console.log("Agents: ", data)
        setCollections({
          ...collections,
          "agent-collection": data,
        })
        setIsLoading(false)
      })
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
