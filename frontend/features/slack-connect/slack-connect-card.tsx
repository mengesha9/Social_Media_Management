"use client"

import { SlackConnectButton } from "@/features/slack-connect/SlackConnectButton"
import React from "react"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"
import { useState } from "react"
import { useRouter } from "next/navigation"

interface SlackConnectCardProps {
  userId: string
}

export default function SlackConnectCard({ userId }: SlackConnectCardProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const router = useRouter()

  const handleDismiss = async (preference: "never_again" | "remind_later") => {
    try {
      const response = await fetch("/api/slack-connect/dismiss", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          preference,
        }),
      })

      if (response.ok) {
        setIsOpen(false)
        setIsVisible(false)
        router.refresh()
      }
    } catch (error) {
    }
  }

  if (!isVisible) {
    return null
  }

  return (
    <div className="bg-card relative rounded-lg border p-4">
      {/* X Button with Popover */}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dismiss"
            className="absolute top-2 right-2 h-8 w-8"
            type="button"
          >
            <X className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          align="end" 
          sideOffset={8} 
          className="w-48 p-2"
          onOpenAutoFocus={(e) => {
            try {
              const target = e.currentTarget as HTMLElement | null
              if (!target) {
                e.preventDefault()
                return
              }
              const firstFocusable = target.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
              if (!firstFocusable) {
                e.preventDefault()
              }
            } catch (error) {
              e.preventDefault()
            }
          }}
        >
          <div className="flex flex-col gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 justify-start px-2 text-sm"
              onClick={() => handleDismiss("remind_later")}
            >
              Remind me later
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 justify-start px-2 text-sm"
              onClick={() => handleDismiss("never_again")}
            >
              Never again
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <h3 className="mb-2 font-medium">Connect with our team</h3>
      <p className="text-muted-foreground mb-3 text-sm">
        Join our Slack workspace to get direct support and connect with other Squib users.
      </p>
      <SlackConnectButton />
    </div>
  )
}
