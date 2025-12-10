"use client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { OrganizationSettingsResult } from "@/fetches/organization/getOrganizationSettings"
import removeOrganizationMember from "@/mutations/agency/removeOrganizationMember"
import { toggleBucketPermission } from "@/mutations/agency/toggleBucketPermission"
import { UserInfo } from "@/types/user"
import { ChevronDownIcon, InfoIcon, TrashIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

export default function MemberClient({
  member,
  buckets,
  removeMember,
  updateBucketPermission,
  user,
}: {
  member: OrganizationSettingsResult["members"][number]
  buckets: OrganizationSettingsResult["buckets"]
  removeMember: () => void
  updateBucketPermission: (bucketId: string, checked: boolean) => void
  user: UserInfo
}) {
  const [isLoading, setIsLoading] = useState<null | "remove" | "toggle">(null)
  const handleRemoveUser = async () => {
    setIsLoading("remove")
    const { error } = await removeOrganizationMember(member.id)
    setIsLoading(null)
    if (error) {
      toast.error("Failed to remove user from organization")
      return
    }
    removeMember()
  }

  const handleToggleBucketPermission = async (bucketId: string, checked: boolean) => {
    setIsLoading("toggle")
    const { error } = await toggleBucketPermission(bucketId, member.id, checked)
    setIsLoading(null)
    if (error) {
      toast.error("Failed to toggle bucket permission")
      return
    }
    updateBucketPermission(bucketId, checked)
  }

  console.log("Member", member)
  console.log("Buckets", buckets)

  const bucketAccessCount =
    buckets.filter((bucket) => bucket.users.some((bucketUser) => bucketUser.userId === member.id))
      .length ?? 0

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="bg-muted flex h-10 w-10 items-center justify-center rounded-full">
          <span className="text-muted-foreground text-sm font-medium">
            {member.fullName?.split(" ")[0].charAt(0).toUpperCase()}
            {member.fullName?.split(" ")[1]?.charAt(0).toUpperCase() || ""}
          </span>
        </div>
        <div className="flex flex-col items-start">
          <span className="text-sm font-medium">{member.fullName}</span>
          <span className="text-muted-foreground text-xs">{member.email}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {user.id !== member.id && (
          <>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" disabled={!!isLoading} className="group">
                  Bucket Access
                  <Badge className="rounded-sm px-1.5 pt-0.25 pb-0" variant="outline-primary">
                    {bucketAccessCount}
                  </Badge>
                  <ChevronDownIcon className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </Button>
              </PopoverTrigger>
              <PopoverContent>
                <div className="flex flex-col gap-2">
                  {buckets.map((bucket) => (
                    <div key={bucket.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{bucket.name}</span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoIcon className="text-muted-foreground hover:text-foreground h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              Contains agents: {bucket.agents.map((agent) => agent.name).join(", ")}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <Switch
                        disabled={!!isLoading}
                        checked={bucket.users.some((bucketUser) => bucketUser.userId === member.id)}
                        onCheckedChange={(checked) =>
                          handleToggleBucketPermission(bucket.id, checked)
                        }
                      />
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <Button
              variant="destructive-outline"
              onClick={handleRemoveUser}
              loading={isLoading === "remove"}
              disabled={!!isLoading}
            >
              <TrashIcon className="h-4 w-4" />
              Remove
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
