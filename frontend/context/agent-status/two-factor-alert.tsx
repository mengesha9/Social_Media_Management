import AnimatedLogo from "@/components/interface/logo/logo-square"
import { AlertDialogContent } from "@/components/ui/alert-dialog"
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
  const [isLoading, setIsLoading] = useState(false)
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
    <AlertDialogContent className="mx-auto max-w-sm">
      <div className="mx-auto flex max-w-xs flex-col items-center justify-center space-y-8 py-4">
        {/* Icon */}
        <AnimatedLogo radius="lg" className="size-16" />

        {/* Title */}
        <div className="space-y-2 text-center">
          <h2 className="text-foreground text-2xl font-semibold">2FA Code</h2>
          <p className="text-muted-foreground">Please enter your 2FA code to start the agent.</p>
        </div>

        {/* Code Input Boxes */}
        <div className="w-full space-y-2">
          <Input ref={twoFactorCodeRef} placeholder="******" onKeyUp={handleKeyPress} autoFocus />
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>

        {/* Submit Button */}
        <div className="w-full space-y-4">
          <Button onClick={handleSubmit} className="w-full">
            Submit
          </Button>
          <p
            onClick={handleCancelStart}
            className="text-muted-foreground hover:text-foreground w-full cursor-pointer text-center text-sm transition-colors hover:underline"
          >
            Cancel
          </p>
        </div>
      </div>
    </AlertDialogContent>
  )
}
