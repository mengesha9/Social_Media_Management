import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import React, { useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, ArrowLeft, XCircle, AlertCircle, Loader2 } from "lucide-react"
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
import { createClient } from "@/lib/supabase/client"

export default function HelpSupportPopup({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}) {
  const [message, setMessage] = useState("")
  const [isSuccess, setIsSuccess] = useState(false)
  const [supportType, setSupportType] = useState("")

  // Slack connection states
  const [showSlackConnect, setShowSlackConnect] = useState(false)
  const [slackEmail, setSlackEmail] = useState("")
  const [slackLoading, setSlackLoading] = useState(false)
  const [slackResponse, setSlackResponse] = useState<"success" | "already-sent" | "error" | null>(
    null,
  )

  const handleSubmit = async () => {
    await createSupportMessage(message, supportType)
    setMessage("")
    setSupportType("")
    setIsSuccess(true)
  }

  const handleDrawerChange = (newOpen: boolean) => {
    onOpenChange(newOpen)
    // Reset success state when opening/closing
    if (!newOpen) {
      setIsSuccess(false)
      setShowSlackConnect(false)
      setSlackEmail("")
      setSlackResponse(null)
    }
  }

  const handleSlackInvite = async () => {
    setSlackLoading(true)
    setSlackResponse(null)

    try {
      // Get current user ID from Supabase auth
      const supabase = createClient()
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        console.error("Authentication error:", authError)
        setSlackResponse("error")
        return
      }

      const response = await fetch("/api/slack-connect/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: slackEmail,
          userId: user.id,
        }),
      })

      const result = await response.json()

      if (response.ok && result.success) {
        setSlackResponse("success")
      } else if (response.status === 429 || result.error?.includes("already")) {
        setSlackResponse("already-sent")
      } else {
        setSlackResponse("error")
      }
    } catch (error) {
      console.error("Failed to send Slack invitation:", error)
      setSlackResponse("error")
    } finally {
      setSlackLoading(false)
    }
  }

  return (
    <>
      {children}
      <Drawer open={open} onOpenChange={handleDrawerChange}>
        <DrawerContent className="flex max-h-full flex-col">
          <DrawerHeader>
            <DrawerTitle></DrawerTitle>
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div className="space-y-6">
              <div className="flex flex-col gap-1.5">
                <h4 className="text-lg leading-none font-semibold">Help & Support</h4>
                <p className="text-muted-foreground text-sm">Get help and support from our team.</p>
              </div>
              {showSlackConnect ? (
                // Slack Connect Form
                <div className="space-y-4 rounded-lg border p-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setShowSlackConnect(false)
                          setSlackEmail("")
                          setSlackResponse(null)
                        }}
                        className="h-8 w-8"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      {slackResponse === "already-sent" ? (
                        <span className="text-lg leading-none font-semibold">Back</span>
                      ) : (
                        <h4 className="text-lg leading-none font-semibold">Join our Slack</h4>
                      )}
                    </div>
                    {slackResponse !== "already-sent" && (
                      <p className="text-muted-foreground text-sm">
                        Enter your email to receive an invitation
                      </p>
                    )}
                  </div>

                  {slackResponse === null && (
                    <div className="space-y-3">
                      <Input
                        type="email"
                        placeholder="Enter your email address"
                        value={slackEmail}
                        onChange={(e) => setSlackEmail(e.target.value)}
                        disabled={slackLoading}
                      />
                      <Button
                        variant="primary"
                        className="w-full"
                        onClick={handleSlackInvite}
                        disabled={
                          !slackEmail.trim() ||
                          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(slackEmail) ||
                          slackLoading
                        }
                        loading={slackLoading}
                      >
                        Send Invitation
                      </Button>
                    </div>
                  )}

                  {slackResponse === "success" && (
                    <div className="flex flex-col items-center gap-3 py-4">
                      <CheckCircle className="h-12 w-12 text-green-500" />
                      <div className="text-center">
                        <h3 className="text-foreground text-sm font-semibold">Invitation sent!</h3>
                        <p className="text-muted-foreground text-xs">
                          Check your email for the Slack invitation.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowSlackConnect(false)
                          setSlackEmail("")
                          setSlackResponse(null)
                        }}
                      >
                        Done
                      </Button>
                    </div>
                  )}

                  {slackResponse === "already-sent" && (
                    <div className="flex flex-col items-center gap-3 py-4">
                      <AlertCircle className="h-12 w-12 text-amber-500" />
                      <div className="text-center">
                        <h3 className="text-foreground text-sm font-semibold">
                          Invitation already sent
                        </h3>
                        <p className="text-muted-foreground text-xs">
                          We've already sent an invitation. Please check your inbox.
                        </p>
                      </div>
                    </div>
                  )}

                  {slackResponse === "error" && (
                    <div className="flex flex-col items-center gap-3 py-4">
                      <XCircle className="h-12 w-12 text-red-500" />
                      <div className="text-center">
                        <h3 className="text-foreground text-sm font-semibold">
                          Something went wrong
                        </h3>
                        <p className="text-muted-foreground text-xs">
                          We couldn't send the invitation. Please try again later.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSlackEmail("")
                          setSlackResponse(null)
                        }}
                      >
                        Try Again
                      </Button>
                    </div>
                  )}
                </div>
              ) : isSuccess ? (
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
                      onOpenChange(false)
                      setIsSuccess(false)
                    }}
                  >
                    Close
                  </Button>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border p-4">
                  <h4 className="text-lg leading-none font-semibold">Send a Message</h4>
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
                </div>
              )}
              {/* Discord Section - Horizontal without Tooltip */}
              <div className="bg-muted relative overflow-hidden rounded-lg p-4">
                <div className="relative z-10 flex flex-row items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h3 className="text-foreground text-sm font-semibold whitespace-nowrap">
                      Join our Discord
                    </h3>
                    <p className="text-muted-foreground max-w-xs text-xs leading-relaxed">
                      Join our community of power users
                    </p>
                  </div>
                  <Link
                    href="https://discord.gg/SGzycxkwKF"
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

              {/* Slack Section */}
              <div className="bg-muted relative overflow-hidden rounded-lg p-4">
                <div className="relative z-10 flex flex-row items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h3 className="text-foreground text-sm font-semibold whitespace-nowrap">
                      Join our Slack
                    </h3>
                    <p className="text-muted-foreground max-w-xs text-xs leading-relaxed">
                      Connect with our team directly
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-40"
                    onClick={() => setShowSlackConnect(true)}
                  >
                    <SlackIcon className="h-4 w-4" />
                    Join Slack
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}
