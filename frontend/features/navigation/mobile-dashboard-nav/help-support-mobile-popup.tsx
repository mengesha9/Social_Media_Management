import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import React, { useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import HoverArrow from "@/components/custom/hover-arrow"
import { CheckCircle } from "lucide-react"
import { createSupportMessage } from "@/mutations/user/support"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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

  const handleSubmit = async () => {
    await createSupportMessage(message, supportType)
    setMessage("")
    setSupportType("")
    setIsSuccess(true)
  }

  const handleDrawerChange = (newOpen: boolean) => {
    onOpenChange(newOpen)
    if (!newOpen) {
      setIsSuccess(false)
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
                      onOpenChange(false)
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
              {/* Discord Section - Horizontal with Tooltip */}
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
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href="https://discord.gg/9hWp7mzJ"
                        target="_blank"
                        className="group flex items-center"
                      >
                        <Button variant="primary" className="w-full">
                          Join Discord
                        </Button>
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="z-50">
                      Join our Discord community for real-time support and networking!
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  )
}
