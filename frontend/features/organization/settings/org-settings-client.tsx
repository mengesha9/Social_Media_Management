"use client"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import JoinReqClient from "@/app/dashboard/(withNav)/organization/settings/join-req-client"
import MemberClient from "@/app/dashboard/(withNav)/organization/settings/member-client"
import { Separator } from "@/components/ui/separator"
import { OrganizationSettingsResult } from "@/fetches/organization/getOrganizationSettings"
import { UserInfo } from "@/types/user"
import { MailIcon } from "lucide-react"
import { useState } from "react"
import InviteByEmailForm from "./members/invite-by-email-form"
import InviteWithCodeForm from "./members/invite-with-code-form"
import OrganizationSettings from "./members/organization-settings"

export default function OrgSettingsClient({
  initialSettings,
  user,
  currentUserRole,
}: {
  initialSettings: OrganizationSettingsResult
  user: UserInfo
  currentUserRole: "owner" | "admin" | "member" | "viewer"
}) {
  const [organizationSettings, setOrganizationSettings] =
    useState<OrganizationSettingsResult>(initialSettings)
  return (
    <div className="flex flex-col">
      <h1 className="font-display text-xl font-medium">Manage Organization</h1>
      <p className="text-muted-foreground">Manage your organization members and their roles.</p>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-background-elevated mt-4 flex flex-col rounded-lg border p-3 md:p-4">
          <h2 className="font-display text-lg font-medium">Organization Members</h2>
          <div className="mt-2 flex flex-col gap-2">
            {organizationSettings.members.map((member) => (
              <MemberClient
                user={user}
                key={member.id}
                member={member}
                buckets={organizationSettings.buckets}
                updateBucketPermission={(bucketId: string, checked: boolean) => {
                  if (checked) {
                    setOrganizationSettings((prev) => ({
                      ...prev,
                      buckets: prev.buckets.map((bucket) =>
                        bucket.id === bucketId
                          ? {
                              ...bucket,
                              users: [
                                ...bucket.users,
                                { id: member.id, userId: member.id, bucketId },
                              ],
                            }
                          : bucket,
                      ),
                    }))
                  } else {
                    setOrganizationSettings((prev) => ({
                      ...prev,
                      buckets: prev.buckets.map((bucket) =>
                        bucket.id === bucketId
                          ? {
                              ...bucket,
                              users: bucket.users.filter(
                                (bucketUser) => bucketUser.userId !== member.id,
                              ),
                            }
                          : bucket,
                      ),
                    }))
                  }
                }}
                removeMember={() => {
                  setOrganizationSettings((prev) => ({
                    ...prev,
                    members: prev.members.filter((m) => m.id !== member.id),
                  }))
                }}
              />
            ))}
          </div>
        </div>
        <div className="bg-background-elevated mt-4 flex flex-col gap-4 rounded-lg border p-3 md:p-4">
          <span className="inline-flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium">Join Requests</h2>
            <div className="flex items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    Invite by Email
                    <MailIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent collisionPadding={16}>
                  <InviteByEmailForm />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    Invite with Code
                    <MailIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent collisionPadding={16}>
                  <InviteWithCodeForm initialCode={organizationSettings.organization?.joinCode} />
                </PopoverContent>
              </Popover>
            </div>
          </span>
          <div className="mt-2 flex flex-col gap-2">
            {organizationSettings.requests.map((request) => (
              <JoinReqClient
                key={request.id}
                request={request as any}
                removeRequest={() => {
                  setOrganizationSettings((prev) => ({
                    ...prev,
                    requests: prev.requests.filter((r) => r.id !== request.id),
                  }))
                }}
                acceptRequest={(userInfo) => {
                  setOrganizationSettings((prev) => ({
                    ...prev,
                    requests: prev.requests.filter((r) => r.id !== request.id),
                    members: [...prev.members, userInfo],
                  }))
                }}
              />
            ))}
          </div>
        </div>
      </div>
      <Separator className="my-4" />

      <OrganizationSettings
        organization={organizationSettings.organization}
        members={organizationSettings.members}
        currentUserRole={currentUserRole}
        currentUserId={user.id}
      />
    </div>
  )
}
