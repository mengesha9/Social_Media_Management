import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import { useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import HoverArrow from "@/components/custom/hover-arrow"
import { CheckCircle } from "lucide-react"

export default function HelpSupportPopup({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("")
  const [open, setOpen] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const handleSubmit = () => {
    console.log(message)
    setMessage("")
    setIsSuccess(true)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    // Reset success state when opening/closing
    if (!newOpen) {
      setIsSuccess(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="mb-8 w-120" side="right" align="start">
        <div className="space-y-6">
          <div className="flex flex-col gap-1.5">
            <h4 className="text-lg leading-none font-semibold">Help & Support</h4>
            <p className="text-muted-foreground text-sm">Get help and support from our team.</p>
          </div>

          {isSuccess ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle className="h-12 w-12 text-green-500" />
              <div className="text-center">
                <h3 className="text-foreground text-sm font-semibold">We have received your message!</h3>
                <p className="text-muted-foreground text-xs">
                  We'll get back to you as soon as possible.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setOpen(false)
                }}
              >
                Close
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Textarea
                placeholder="Enter your message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <Button
                variant="primary"
                className="w-full"
                onClick={handleSubmit}
                disabled={!message.trim()}
              >
                Send
              </Button>
            </div>
          )}

          <Separator />
          <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-purple-600/20 via-purple-500/30 to-purple-600/20 p-4">
            <div className="relative z-10 flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <h3 className="text-foreground text-sm font-semibold">Join our Discord</h3>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Connect with founders, marketers, and early adopters shaping the future of AI
                  agents
                </p>
              </div>
              <Link
                href="https://discord.gg/squib"
                target="_blank"
                className="group flex w-full items-center justify-center gap-2 rounded-full bg-purple-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-purple-700"
              >
                Join Discord
                <HoverArrow className="text-white" />
              </Link>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
