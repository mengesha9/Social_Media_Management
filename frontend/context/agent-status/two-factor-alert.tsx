import {
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RealtimeChannel } from "@supabase/supabase-js"
import { RefObject, useEffect, useRef, useState } from "react"

interface TwoFactorAlertProps {
  channelRef: RefObject<RealtimeChannel | null>
  twoFactorError: string | null
}

export default function TwoFactorAlert({ channelRef, twoFactorError }: TwoFactorAlertProps) {
  const [error, setError] = useState<string | null>(twoFactorError)
  const twoFactorCodeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setError(twoFactorError)
  }, [twoFactorError])

  const handleSubmit = async () => {
    if (!twoFactorCodeRef.current) return
    if (!channelRef.current) return
    const code = twoFactorCodeRef.current.value
    if (code.replace(" ", "").trim() === "") {
      setError("Please enter a valid 2FA code")
      return
    }
    setError(null)
    channelRef.current.send({
      type: "broadcast",
      event: "client",
      payload: { message: code },
    })
    // Clear the input after submitting
    twoFactorCodeRef.current.value = ""
  }

  const handleCancelStart = () => {
    if (!channelRef.current) return
    channelRef.current.send({
      type: "broadcast",
      event: "client",
      payload: { message: "cancel-start" },
    })
  }

  // Handle Enter key press to submit
  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      handleSubmit()
    }
  }

  if (!channelRef.current) return null

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>2FA Needed</AlertDialogTitle>
      </AlertDialogHeader>
      <AlertDialogDescription>
        Please enter your 2FA code to start the agent.
      </AlertDialogDescription>
      <Input
        ref={twoFactorCodeRef}
        placeholder="Enter 2FA code"
        onKeyPress={handleKeyPress}
        autoFocus
      />
      {error && <p className="text-destructive">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel asChild>
          <Button variant="ghost" onClick={handleCancelStart}>
            Cancel
          </Button>
        </AlertDialogCancel>
        <Button onClick={handleSubmit}>Submit</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}
