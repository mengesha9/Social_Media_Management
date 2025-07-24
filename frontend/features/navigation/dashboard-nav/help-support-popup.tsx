import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle } from "lucide-react"
import { createSupportMessage } from "@/mutations/user/support"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import DiscordIcon from "@/components/interface/brand-icons/discord-icon"
import SlackIcon from "@/components/interface/brand-icons/slack-icon"

export default function HelpSupportPopup({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("")
  const [open, setOpen] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [supportType, setSupportType] = useState("")

  const handleSubmit = async () => {
    await createSupportMessage(message, supportType)
    setMessage("")
    setSupportType("")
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
      <PopoverContent className="mb-2 ml-1 w-120" side="right" align="start">
        <div className="space-y-6">
          <div className="flex flex-col gap-1.5">
            <h4 className="text-lg leading-none font-semibold">Help & Support</h4>
            <p className="text-muted-foreground text-sm">Get help and support from our team.</p>
          </div>

          {isSuccess ? (
            <div className="flex flex-col items-center gap-3 py-4">
              <CheckCircle className="h-12 w-12 text-green-500" />
              <div className="text-center">
                <h3 className="text-foreground text-sm font-semibold">
                  We have received your message!
                </h3>
                <p className="text-muted-foreground text-xs">
                  We'll get back to you as soon as possible.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setOpen(false)
                  setIsSuccess(false)
                }}
              >
                Close
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Select value={supportType} onValueChange={setSupportType}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bug">Bug</SelectItem>
                  <SelectItem value="Question">Question</SelectItem>
                  <SelectItem value="Complaint">Complaint</SelectItem>
                  <SelectItem value="Feature Request">Feature Request</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
              <Textarea
                placeholder="Enter your message"
                value={message}
                rows={4}
                onChange={(e) => setMessage(e.target.value)}
              />
              <Button
                variant="primary"
                className="w-full"
                onClick={handleSubmit}
                disabled={!message.trim() || !supportType}
              >
                Send
              </Button>
            </div>
          )}

          {/* Discord Section - Horizontal without Tooltip */}
          <div className="bg-muted relative overflow-hidden rounded-lg p-4">
            <div className="relative z-10 flex flex-row items-center justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="text-foreground text-sm font-semibold whitespace-nowrap">
                  Join our Discord
                </h3>
                <p className="text-muted-foreground max-w-xs truncate text-xs leading-relaxed">
                  Join our community of power users
                </p>
              </div>
              <Link
                href="https://discord.gg/9hWp7mzJ"
                target="_blank"
                className="group flex w-40 items-center"
              >
                <Button variant="outline" size="lg" className="w-full">
                  <DiscordIcon className="h-4 w-4" />
                  Join Discord
                </Button>
              </Link>
            </div>
          </div>

          <div className="bg-muted relative overflow-hidden rounded-lg p-4">
            <div className="relative z-10 flex flex-row items-center justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="text-foreground text-sm font-semibold whitespace-nowrap">
                  Join our Slack
                </h3>
                <p className="text-muted-foreground max-w-xs truncate text-xs leading-relaxed">
                  Join our community of power users
                </p>
              </div>
              <Link href="/slack-connect" className="group flex w-40 items-center">
                <Button variant="outline" size="lg" className="w-full">
                  <SlackIcon className="h-4 w-4" />
                  Join Slack
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
