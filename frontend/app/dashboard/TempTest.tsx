"use client"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AGENT_API_START_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { createClient } from "@/lib/supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"
import React, { useRef, useState } from "react"

export default function TempTest() {
  const [agentId, setAgentId] = useState("")
  const [needs2fa, setNeeds2fa] = useState(false)
  const [twoFactorCode, setTwoFactorCode] = useState("")
  const channelRef = useRef<RealtimeChannel>(null)
  const supabase = createClient()

  const handleTest = async () => {
    // first we create a channel and subscribe to it with some callbacks
    channelRef.current = supabase
      .channel(`2fa-${agentId}`)
      .on("broadcast", { event: "sigma" }, onChannelMessage)
      .subscribe(async (status) => {
        if (status !== "SUBSCRIBED") {
          channelRef.current?.unsubscribe()
        }
        const response = await fetchWithAuthClient(
          AGENT_API_START_URL(agentId),
          {
            method: "POST",
          }
        )
        if (!response.ok) {
          console.log("Failed to start agent, " + (await response.text()))
        }
        const data = await response.json()
        console.log(data)
      })
  }

  const onChannelMessage = (payload: {
    event: string
    payload: { message?: string }
  }) => {
    if (
      payload.event !== "sigma" ||
      !payload.payload.message ||
      payload.payload.message !== "2fa-needed"
    ) {
      return
    }
    setNeeds2fa(true)
  }

  const handle2fa = async () => {
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "client",
        payload: { message: twoFactorCode },
      })
    }
  }

  return (
    <div className="fixed top-8 right-8 flex w-80 flex-col gap-2">
      <Input value={agentId} onChange={(e) => setAgentId(e.target.value)} />
      <Button onClick={handleTest}>Test</Button>
      <AlertDialog open={needs2fa} onOpenChange={setNeeds2fa}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>2FA Required</AlertDialogTitle>
          </AlertDialogHeader>
          <Input
            type="text"
            value={twoFactorCode}
            onChange={(e) => setTwoFactorCode(e.target.value)}
          />
          <Button onClick={handle2fa}>Submit</Button>
          <Button onClick={() => channelRef.current?.unsubscribe()}>
            Unsubscribe
          </Button>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
