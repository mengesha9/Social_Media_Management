"use client"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import refreshOrganizationJoinCode from "@/mutations/agency/refreshOrganizationJoinCode"
import { scrambleJoinCode } from "@/utils/joinCodes"
import { cn } from "@/utils/ui/utils"
import { ClipboardIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface InviteWithCodeFormProps {
  initialCode: string | undefined
}
// hoisting state up
export default function InviteWithCodeForm({ initialCode }: InviteWithCodeFormProps) {
  const [code, setCode] = useState<string | undefined>(initialCode)
  const [isLoading, setIsLoading] = useState(false)

  const handleCopy = async () => {
    if (!code || isLoading) return
    try {
      await navigator.clipboard.writeText(code)
      toast.success("Code copied to clipboard")
    } catch (error) {
      toast.error("Failed to copy code")
    }
  }

  const handleRefresh = async () => {
    setIsLoading(true)
    const { data, error } = await refreshOrganizationJoinCode()
    setIsLoading(false)
    if (error) {
      toast.error("Failed to refresh code")
      return
    }
    setCode(data ?? undefined)
  }

  const handleCopyLink = async () => {
    if (!code) return
    try {
      const scrambledCode = scrambleJoinCode(code)
      await navigator.clipboard.writeText(
        `${window.location.origin}/accounts/join-organization?code=${scrambledCode}`,
      )
      toast.success("Link copied to clipboard")
    } catch (error) {
      toast.error("Failed to copy link")
    }
  }

  return (
    <InviteWithCodeFormInternal
      code={code}
      isLoading={isLoading}
      handleCopy={handleCopy}
      handleRefresh={handleRefresh}
      handleCopyLink={handleCopyLink}
    />
  )
}

function InviteWithCodeFormInternal({
  code,
  isLoading,
  handleCopy,
  handleRefresh,
  handleCopyLink,
}: {
  code: string | undefined
  isLoading: boolean
  handleCopy: () => Promise<void>
  handleRefresh: () => Promise<void>
  handleCopyLink: () => Promise<void>
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">
        Share this code with your team members to invite them to the organization.
      </p>
      <div
        onClick={handleCopy}
        className={cn(
          "bg-card group hover:bg-accent relative flex cursor-pointer items-center justify-center rounded-md border p-4",
          (isLoading || !code) && "pointer-events-none",
        )}
      >
        <p
          className={cn(
            "font-mono text-xl font-medium tracking-widest transition-opacity duration-100",
            isLoading && "opacity-0",
          )}
        >
          {code ? code : "No code"}
        </p>
        <ClipboardIcon className="text-muted-foreground absolute top-1/2 right-4 size-4 -translate-y-1/2 opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
      </div>
      <Button variant="outline" onClick={handleRefresh} loading={isLoading}>
        Refresh Code
      </Button>
      <Separator className="my-2" />
      <p className="text-sm font-medium">
        Or share this link with your team members to invite them to the organization.
      </p>
      <Button variant="outline" onClick={handleCopyLink}>
        Copy Link
        <ClipboardIcon className="size-4" />
      </Button>
    </div>
  )
}
