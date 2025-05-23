"use client"
import { Button } from "@/components/ui/button"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import React, { useState } from "react"

export default function TempReqBtn() {
  const [loading, setLoading] = useState<null | string>(null)
  const [character, setCharacter] = useState<null | any>(null)

  const handleCreateCharacter = async () => {
    try {
      setLoading("create")
      const res = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/enigma/create`,
        {
          method: "POST",
          body: JSON.stringify({ username: "jaredpalmer" }),
        }
      )
      if (!res.ok) {
        throw new Error(`Failed to create agent, got: ${res.statusText}`)
      }

      const data = await res.json()
      if (data.error || !data.data) {
        throw new Error(`Failed to create character, got: ${data.error}`)
      }
      setCharacter(data.data)
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(null)
    }
  }

  const handleCreateAgent = async () => {
    try {
      setLoading("create-agent")
      const res = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/sigma/create`,
        {
          method: "POST",
          body: JSON.stringify(character),
        }
      )
      if (!res.ok) {
        throw new Error(`Failed to create agent, got: ${res.statusText}`)
      }

      const data = await res.json()
      setCharacter(data)
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="fixed top-12 left-12 z-50 flex flex-col gap-4">
      <Button
        disabled={character !== null}
        loading={loading === "create"}
        onClick={handleCreateCharacter}
      >
        Create Character
      </Button>
      <Button
        disabled={character === null}
        loading={loading === "create-agent"}
        onClick={handleCreateAgent}
      >
        Create Agent
      </Button>
    </div>
  )
}
