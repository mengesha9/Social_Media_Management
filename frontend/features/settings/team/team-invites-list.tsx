"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import cancelTeamInvite from "@/mutations/team/cancelTeamInvite"
import resendTeamInvite from "@/mutations/team/resendTeamInvite"
import { format } from "date-fns"
import { Mail, MoreVertical, RefreshCw, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

type TeamInvite = {
  id: string
  email: string
  role: "admin" | "member" | "viewer"
  status: "pending" | "accepted" | "expired"
  createdAt: Date
  expiresAt: Date
  createdByUser: {
    id: string
    email: string
    fullName: string | null
  } | null
}

interface TeamInvitesListProps {
  invites: TeamInvite[]
  onInviteCancelled: (inviteId: string) => void
}

export default function TeamInvitesList({ invites, onInviteCancelled }: TeamInvitesListProps) {
  const [loadingInviteId, setLoadingInviteId] = useState<string | null>(null)

  if (invites.length === 0) {
    return (
      <div className="text-muted-foreground py-8 text-center text-sm">
        No pending invites. Invite someone to get started.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {invites.map((invite) => (
        <div key={invite.id} className="flex items-center justify-between rounded-lg border p-3">
          <div className="flex items-center gap-3">
            <div className="bg-muted flex h-10 w-10 items-center justify-center rounded-full">
              <Mail className="text-muted-foreground h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{invite.email}</span>
                <Badge variant="outline" className="text-xs">
                  {invite.role}
                </Badge>
                <Badge
                  variant={
                    invite.status === "pending"
                      ? "default"
                      : invite.status === "accepted"
                        ? "secondary"
                        : "destructive"
                  }
                  className="text-xs"
                >
                  {invite.status}
                </Badge>
              </div>
              <span className="text-muted-foreground text-xs">
                Expires {format(new Date(invite.expiresAt), "MMM d, yyyy")}
              </span>
            </div>
          </div>
          {invite.status === "pending" && (
            <InviteActions
              invite={invite}
              isLoading={loadingInviteId === invite.id}
              onLoadingChange={(loading) => setLoadingInviteId(loading ? invite.id : null)}
              onCancelled={() => onInviteCancelled(invite.id)}
            />
          )}
        </div>
      ))}
    </div>
  )
}

function InviteActions({
  invite,
  isLoading,
  onLoadingChange,
  onCancelled,
}: {
  invite: TeamInvite
  isLoading: boolean
  onLoadingChange: (loading: boolean) => void
  onCancelled: () => void
}) {
  const handleResend = async () => {
    onLoadingChange(true)
    const { error } = await resendTeamInvite(invite.id)
    onLoadingChange(false)

    if (error) {
      toast.error("Failed to resend invite")
      return
    }

    toast.success("Invite resent successfully")
  }

  const handleCancel = async () => {
    onLoadingChange(true)
    const { error } = await cancelTeamInvite(invite.id)
    onLoadingChange(false)

    if (error) {
      toast.error("Failed to cancel invite")
      return
    }

    onCancelled()
    toast.success("Invite cancelled successfully")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" disabled={isLoading}>
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleResend} disabled={isLoading}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Resend Invite
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleCancel} disabled={isLoading} className="text-destructive">
          <X className="mr-2 h-4 w-4" />
          Cancel Invite
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
