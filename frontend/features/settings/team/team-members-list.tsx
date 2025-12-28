"use client"

import { Badge } from "@/components/ui/badge"
import { UserInfo } from "@/types/user"

type TeamMember = {
  userId: string
  role: "owner" | "admin" | "member" | "viewer"
  email: string
  fullName: string | null
  createdAt: Date
  buckets: Array<{ id: string; name: string }>
}

type Bucket = {
  id: string
  name: string
}

interface TeamMembersListProps {
  members: TeamMember[]
  buckets: Bucket[]
  currentUser: UserInfo
  onMemberUpdated: (member: TeamMember) => void
  onMemberRemoved: (userId: string) => void
}

export default function TeamMembersList({
  members,
  buckets,
  currentUser,
  onMemberUpdated,
  onMemberRemoved,
}: TeamMembersListProps) {
  if (members.length === 0) {
    return (
      <div className="text-muted-foreground py-8 text-center text-sm">
        No team members yet. Invite someone to get started.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {members.map((member) => (
        <div
          key={member.userId}
          className="flex items-center justify-between rounded-lg border p-3"
        >
          <div className="flex items-center gap-3">
            <div className="bg-muted flex h-10 w-10 items-center justify-center rounded-full">
              <span className="text-muted-foreground text-sm font-medium">
                {member.fullName
                  ? member.fullName
                      .split(" ")
                      .map((n) => n.charAt(0))
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()
                  : member.email.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{member.fullName || member.email}</span>
                <Badge variant="outline" className="text-xs">
                  {member.role}
                </Badge>
              </div>
              <span className="text-muted-foreground text-xs">{member.email}</span>
              {member.buckets.length > 0 && (
                <span className="text-muted-foreground mt-1 text-xs">
                  {member.buckets.length} bucket{member.buckets.length !== 1 ? "s" : ""} assigned
                </span>
              )}
            </div>
          </div>
          {currentUser.id !== member.userId && member.role !== "owner" && (
            <TeamMemberActions
              member={member}
              buckets={buckets}
              onUpdated={onMemberUpdated}
              onRemoved={onMemberRemoved}
            />
          )}
        </div>
      ))}
    </div>
  )
}

import TeamMemberActions from "./team-member-actions"
