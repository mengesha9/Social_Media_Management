"use client"

import { Separator } from "@/components/ui/separator"
import { UserInfo } from "@/types/user"
import { useState } from "react"
import InviteTeamMemberForm from "./invite-team-member-form"
import TeamInvitesList from "./team-invites-list"
import TeamMembersList from "./team-members-list"

type TeamMember = {
  userId: string
  role: "owner" | "admin" | "member" | "viewer"
  email: string
  fullName: string | null
  createdAt: Date
  buckets: Array<{ id: string; name: string }>
}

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

type Bucket = {
  id: string
  name: string
}

interface TeamSettingsWrapperProps {
  initialMembers: TeamMember[]
  initialInvites: TeamInvite[]
  initialBuckets: Bucket[]
  user: UserInfo
}

export default function TeamSettingsWrapper({
  initialMembers,
  initialInvites,
  initialBuckets,
  user,
}: TeamSettingsWrapperProps) {
  const [members, setMembers] = useState<TeamMember[]>(initialMembers)
  const [invites, setInvites] = useState<TeamInvite[]>(initialInvites)
  const [buckets] = useState<Bucket[]>(initialBuckets)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-xl font-medium">Team Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage team members, their roles, and bucket access
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="bg-background-elevated flex flex-col rounded-lg border p-4">
          <h2 className="font-display text-lg font-medium">Team Members</h2>
          <div className="mt-4 flex flex-col gap-2">
            <TeamMembersList
              members={members}
              buckets={buckets}
              currentUser={user}
              onMemberUpdated={(updatedMember) => {
                setMembers((prev) =>
                  prev.map((m) => (m.userId === updatedMember.userId ? updatedMember : m)),
                )
              }}
              onMemberRemoved={(userId) => {
                setMembers((prev) => prev.filter((m) => m.userId !== userId))
              }}
            />
          </div>
        </div>

        <div className="bg-background-elevated flex flex-col gap-4 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-medium">Pending Invites</h2>
            <InviteTeamMemberForm
              buckets={buckets}
              onInviteCreated={(newInvite) => {
                setInvites((prev) => [newInvite, ...prev])
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <TeamInvitesList
              invites={invites}
              onInviteCancelled={(inviteId) => {
                setInvites((prev) => prev.filter((i) => i.id !== inviteId))
              }}
            />
          </div>
        </div>
      </div>

      <Separator />
    </div>
  )
}
