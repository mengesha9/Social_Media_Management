"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import React, { useState } from "react"

export default function CreateButton({ client }: { client: "twitter" | "linkedin" }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const handleClick = async () => {
    setIsLoading(true)
    const { data, error } = await createNewAgent(client)
    if (error || !data) {
      toast({
        title: "Error",
        description: "Failed to create agent",
        variant: "destructive",
      })
      return
    }
    router.push(`/build-agent/${data.id}/setup`)
    setIsLoading(false)
  }
  return (
    <div
      onClick={handleClick}
      className="border-border bg-background flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border p-4 text-center transition-shadow hover:shadow-md"
    >
      <div className="flex items-center justify-center">
        {client === "linkedin" ? (
          <LinkedinIcon className="h-10 w-10" />
        ) : (
          <TwitterIcon className="h-10 w-10" />
        )}
      </div>
      <span className="text-sm font-medium">{client === "linkedin" ? "LinkedIn" : "Twitter"}</span>
    </div>
  )
}
