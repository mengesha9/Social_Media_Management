import TeamSettingsWrapper from "@/features/settings/team/team-settings-wrapper"
import { getAgencyBuckets } from "@/fetches/team/getAgencyBuckets"
import { getTeamInvites } from "@/fetches/team/getTeamInvites"
import { getTeamMembers } from "@/fetches/team/getTeamMembers"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export const dynamic = "force-dynamic"

export default async function TeamSettingsPage() {
  const [
    { data: userInfo, error: userInfoError },
    { data: members, error: membersError },
    { data: invites, error: invitesError },
    { data: buckets, error: bucketsError },
  ] = await Promise.all([
    getUserInfo({ withAgencyRole: true }),
    getTeamMembers(),
    getTeamInvites(),
    getAgencyBuckets(),
  ])

  if (userInfoError || !userInfo) {
    return <div>Error fetching user info</div>
  }

  if (membersError) {
    return <div>Error fetching team members</div>
  }

  if (invitesError) {
    return <div>Error fetching team invites</div>
  }

  if (bucketsError) {
    return <div>Error fetching buckets</div>
  }

  const canManageTeam =
    userInfo.agencyRole?.role === "owner" || userInfo.agencyRole?.role === "admin"

  if (!canManageTeam) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-xl font-medium">Team Settings</h1>
        <p className="text-muted-foreground">
          You don&apos;t have permission to manage team members.
        </p>
      </div>
    )
  }

  return (
    <TeamSettingsWrapper
      initialMembers={
        members?.map((member) => ({
          ...member,
          createdAt:
            typeof member.createdAt === "string" ? new Date(member.createdAt) : member.createdAt,
        })) || []
      }
      initialInvites={
        invites
          ?.filter((invite) => invite.role !== "owner")
          .map((invite) => ({
            id: invite.id,
            email: invite.email,
            role: invite.role as "admin" | "member" | "viewer",
            status: invite.status,
            createdAt:
              typeof invite.createdAt === "string" ? new Date(invite.createdAt) : invite.createdAt,
            expiresAt:
              typeof invite.expiresAt === "string" ? new Date(invite.expiresAt) : invite.expiresAt,
            createdByUser: invite.createdByUser
              ? {
                  id: invite.createdByUser.id,
                  email: (invite.createdByUser as any).email || "",
                  fullName: (invite.createdByUser as any).fullName || null,
                }
              : null,
          })) || []
      }
      initialBuckets={buckets || []}
      user={userInfo}
    />
  )
}
