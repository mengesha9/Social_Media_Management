"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import SlackIcon from "@/components/interface/brand-icons/slack-icon"
import { SlackInvitationModal } from "./SlackInvitationModal"

export function SlackConnectButton() {
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <Button 
        onClick={() => setIsModalOpen(true)}
        variant="outline"
        className="gap-2"
      >
        <SlackIcon className="h-4 w-4" />
        Connect via Slack
      </Button>
      
      <SlackInvitationModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  )
}