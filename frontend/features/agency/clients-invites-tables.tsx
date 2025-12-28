"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import getAgencyInvites, { type AgencyInvite } from "@/fetches/agency/getAgencyInvites"
import { createAgencyInvite } from "@/mutations/agency/createAgencyInvite"
import { toast } from "@/utils/toast"
import { format } from "date-fns"
import { Copy, Loader2, Mail, RefreshCw } from "lucide-react"
import { useEffect, useState } from "react"
import InviteClientDialog from "./invite-client-dialog"

interface ClientsInvitesTablesProps {
  canManageInvites?: boolean
}

const inviteTypeLabels: Record<string, string> = {
  onboarding_oauth_dashboard: "Onboarding + OAuth + Dashboard",
  onboarding_oauth: "Onboarding + OAuth",
  oauth_dashboard: "OAuth + Dashboard",
  oauth_only: "OAuth Only",
  onboarding_only: "Onboarding Only",
}

const platformLabels: Record<string, string> = {
  twitter: "Twitter",
  linkedin: "LinkedIn",
  reddit: "Reddit",
}

function getStatusBadge(status: string) {
  switch (status) {
    case "pending":
      return (
        <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600">
          Pending
        </Badge>
      )
    case "accepted":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-600">
          Accepted
        </Badge>
      )
    case "expired":
      return (
        <Badge variant="outline" className="bg-gray-500/10 text-gray-600">
          Expired
        </Badge>
      )
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

function isExpired(expiresAt: Date): boolean {
  return new Date(expiresAt) < new Date()
}

export default function ClientsInvitesTables({
  canManageInvites = false,
}: ClientsInvitesTablesProps) {
  const [invites, setInvites] = useState<AgencyInvite[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null)

  useEffect(() => {
    loadInvites()
  }, [])

  const loadInvites = async () => {
    setIsLoading(true)
    try {
      const result = await getAgencyInvites()
      if (result.error) {
        toast({
          title: "Error",
          description: result.error || "Failed to load invites",
          variant: "destructive",
        })
        return
      }
      setInvites(result.data || [])
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load invites",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const copyInviteLink = (token: string) => {
    const url = `${window.location.origin}/invite/${token}`
    navigator.clipboard.writeText(url)
    toast({
      title: "Copied",
      description: "Invite link copied to clipboard",
    })
  }

  const resendInvite = async (invite: AgencyInvite) => {
    setResendingInviteId(invite.id)
    try {
      const result = await createAgencyInvite(
        invite.email,
        invite.platform,
        invite.inviteType as any,
        invite.agencyBucketId,
      )

      if (result.error || !result.data) {
        toast({
          title: "Error",
          description: result.error || "Failed to resend invite",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Invite resent",
        description: `New invite link created for ${invite.email}`,
      })

      await loadInvites()
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setResendingInviteId(null)
    }
  }

  // Separate invites into pending and accepted
  const pendingInvites = invites.filter((invite) => {
    const expired = isExpired(invite.expiresAt)
    const effectiveStatus = expired && invite.status === "pending" ? "expired" : invite.status
    return effectiveStatus === "pending" || effectiveStatus === "expired"
  })

  const acceptedInvites = invites.filter((invite) => invite.status === "accepted")

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Pending Invites Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Pending Invites</h2>
          {canManageInvites && (
            <>
              <InviteClientDialog
                isOpen={isDialogOpen}
                onOpenChange={setIsDialogOpen}
                onInviteCreated={loadInvites}
              />
              <Button onClick={() => setIsDialogOpen(true)}>
                <Mail className="mr-2 h-4 w-4" />
                Create Invite
              </Button>
            </>
          )}
        </div>

        {pendingInvites.length === 0 ? (
          <div className="rounded-lg border p-8 text-center">
            <p className="text-muted-foreground">
              No pending invites. Create your first invite to get started.
            </p>
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Bucket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvites.map((invite) => {
                  const expired = isExpired(invite.expiresAt)
                  const effectiveStatus =
                    expired && invite.status === "pending" ? "expired" : invite.status
                  const inviteWithRelations = invite as AgencyInvite & {
                    agencyBucket?: { name: string } | null
                  }

                  return (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">{invite.email}</TableCell>
                      <TableCell>{platformLabels[invite.platform] || invite.platform}</TableCell>
                      <TableCell className="max-w-xs truncate">
                        {inviteTypeLabels[invite.inviteType] || invite.inviteType}
                      </TableCell>
                      <TableCell>{inviteWithRelations.agencyBucket?.name || "Unknown"}</TableCell>
                      <TableCell>{getStatusBadge(effectiveStatus)}</TableCell>
                      <TableCell>{format(new Date(invite.createdAt), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <span className={expired ? "text-red-600" : ""}>
                          {format(new Date(invite.expiresAt), "MMM d, yyyy")}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyInviteLink(invite.token)}
                            title="Copy invite link"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          {effectiveStatus === "pending" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => resendInvite(invite)}
                              disabled={resendingInviteId === invite.id}
                              title="Resend invite (creates new token)"
                            >
                              {resendingInviteId === invite.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Accepted Invites Table */}
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold">Accepted Invites</h2>

        {acceptedInvites.length === 0 ? (
          <div className="rounded-lg border p-8 text-center">
            <p className="text-muted-foreground">No accepted invites yet.</p>
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Bucket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Accepted</TableHead>
                  <TableHead>Associated Agents</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {acceptedInvites.map((invite) => {
                  const inviteWithRelations = invite as AgencyInvite & {
                    agencyBucket?: {
                      name: string
                      agents?: Array<{ id: string; name: string }>
                    } | null
                  }
                  const agents = inviteWithRelations.agencyBucket?.agents || []

                  return (
                    <TableRow key={invite.id}>
                      <TableCell className="font-medium">{invite.email}</TableCell>
                      <TableCell>{platformLabels[invite.platform] || invite.platform}</TableCell>
                      <TableCell className="max-w-xs truncate">
                        {inviteTypeLabels[invite.inviteType] || invite.inviteType}
                      </TableCell>
                      <TableCell>{inviteWithRelations.agencyBucket?.name || "Unknown"}</TableCell>
                      <TableCell>{getStatusBadge(invite.status)}</TableCell>
                      <TableCell>
                        {invite.acceptedAt
                          ? format(new Date(invite.acceptedAt), "MMM d, yyyy")
                          : "N/A"}
                      </TableCell>
                      <TableCell>
                        {agents.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {agents.map((agent) => (
                              <Badge key={agent.id} variant="outline" className="text-xs">
                                {agent.name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">No agents</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
