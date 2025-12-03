"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { updateAgentCredentials } from "@/mutations/credentials/updateAgentCredentials"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { AlertCircle, LinkIcon, MailIcon, UserIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import React, { useState } from "react"

export default function RelinkCredentialsDialog({
  agent,
  user,
  children,
}: {
  agent: AgentInfo<{ withCredentials: true }>
  user: UserInfo<{ withCredentials: true }>
  children?: React.ReactNode
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [selectedCredentialId, setSelectedCredentialId] = useState<string | null>(null)
  const router = useRouter()

  // Helper function to get platform display name
  const getPlatformDisplayName = (client: string) => {
    if (client === "twitter") return "X"
    if (client === "reddit") return "Reddit"
    return "LinkedIn"
  }

  // Get platform-specific credentials
  const platformCredentials = user.credentials.filter(
    (credential) => credential.client === agent.client,
  )

  const handleLinkCredential = async () => {
    if (!selectedCredentialId) return

    setIsLoading(true)
    const { foundCredentials, error } = await updateAgentCredentials(agent.id, selectedCredentialId)

    if (error || !foundCredentials) {
      toast({
        title: "Error",
        description: error || "Failed to link credentials",
        variant: "destructive",
      })
    } else {
      toast({
        title: "Success",
        description: "Credentials linked successfully. You can now start your agent.",
      })
      setIsOpen(false)
      // Refresh the page to update the UI
      router.refresh()
    }
    setIsLoading(false)
  }

  const triggerButton = children || (
    <Button variant="outline" size="sm" className="gap-2">
      <LinkIcon className="h-4 w-4" />
      Link Credentials
    </Button>
  )

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{triggerButton}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Link Credentials to Agent</DialogTitle>
          <DialogDescription>
            Select a {getPlatformDisplayName(agent.client)} account to link to this agent.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {platformCredentials.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center">
              <AlertCircle className="text-muted-foreground mx-auto h-8 w-8" />
              <p className="text-muted-foreground mt-2 text-sm">
                No {getPlatformDisplayName(agent.client)} accounts found.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setIsOpen(false)
                  router.push("/dashboard/settings/platforms")
                }}
              >
                Add Account
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {platformCredentials.map((credential) => {
                const isSelected = credential.id === selectedCredentialId
                const dataClient = credential.data.client

                return (
                  <div
                    key={credential.id}
                    onClick={() => setSelectedCredentialId(credential.id)}
                    className={`flex w-full cursor-pointer items-start gap-3 rounded-md border px-3 py-3 transition-all duration-75 ${
                      isSelected
                        ? "bg-primary/10 border-primary"
                        : "hover:bg-muted bg-background-elevated"
                    } ${isLoading ? "pointer-events-none opacity-50" : ""} `}
                  >
                    <div
                      className={`mt-1 h-4 w-4 flex-shrink-0 rounded-full border-2 transition-colors ${
                        isSelected ? "bg-primary border-primary" : "border-muted-foreground"
                      } `}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 text-sm font-medium">
                          <UserIcon className="h-4 w-4" />
                          {dataClient === "twitter"
                            ? `@${credential.data.username}`
                            : dataClient === "reddit"
                              ? `u/${(credential.data as any).username}`
                              : (credential.data as any).name}
                        </span>
                        {credential.lastError && (
                          <Badge variant="destructive" className="text-xs">
                            Error
                          </Badge>
                        )}
                      </div>
                      <span className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                        <MailIcon className="h-3 w-3" />
                        {(credential.data as any).email || "N/A"}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {platformCredentials.length > 0 && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isLoading}>
                Cancel
              </Button>
              <Button
                onClick={handleLinkCredential}
                disabled={!selectedCredentialId || isLoading}
                loading={isLoading}
              >
                Link Credentials
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
