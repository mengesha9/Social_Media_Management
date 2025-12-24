"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import removeTeamMember from "@/mutations/team/removeTeamMember"
import updateTeamMemberRole from "@/mutations/team/updateTeamMemberRole"
import { MoreVertical, Settings, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import TeamMemberBucketsManager from "./team-member-buckets-manager"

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

interface TeamMemberActionsProps {
  member: TeamMember
  buckets: Bucket[]
  onUpdated: (member: TeamMember) => void
  onRemoved: (userId: string) => void
}

export default function TeamMemberActions({
  member,
  buckets,
  onUpdated,
  onRemoved,
}: TeamMemberActionsProps) {
  const [isLoading, setIsLoading] = useState<"role" | "remove" | null>(null)
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const [bucketsPopoverOpen, setBucketsPopoverOpen] = useState(false)

  const handleRoleChange = async (newRole: "admin" | "member" | "viewer") => {
    if (newRole === member.role) {
      setRoleMenuOpen(false)
      return
    }

    setIsLoading("role")
    const { error } = await updateTeamMemberRole(member.userId, newRole)
    setIsLoading(null)
    setRoleMenuOpen(false)

    if (error) {
      toast.error("Failed to update role")
      return
    }

    onUpdated({ ...member, role: newRole })
    toast.success("Role updated successfully")
  }

  const handleRemove = async () => {
    setIsLoading("remove")
    const { error } = await removeTeamMember(member.userId)
    setIsLoading(null)

    if (error) {
      toast.error("Failed to remove team member")
      return
    }

    onRemoved(member.userId)
    toast.success("Team member removed successfully")
  }

  return (
    <div className="flex items-center gap-2">
      <Popover open={bucketsPopoverOpen} onOpenChange={setBucketsPopoverOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" disabled={!!isLoading} className="group">
            Bucket Access
            <Badge className="rounded-sm px-1.5 pt-0.25 pb-0" variant="outline-primary">
              {member.buckets.length}
            </Badge>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80">
          <TeamMemberBucketsManager
            member={member}
            buckets={buckets}
            onBucketsUpdated={(updatedBuckets) => {
              onUpdated({ ...member, buckets: updatedBuckets })
              setBucketsPopoverOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>

      <DropdownMenu open={roleMenuOpen} onOpenChange={setRoleMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" disabled={!!isLoading}>
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => handleRoleChange("admin")}
            disabled={member.role === "admin" || isLoading === "role"}
          >
            <Settings className="mr-2 h-4 w-4" />
            Set as Admin
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleRoleChange("member")}
            disabled={member.role === "member" || isLoading === "role"}
          >
            <Settings className="mr-2 h-4 w-4" />
            Set as Member
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleRoleChange("viewer")}
            disabled={member.role === "viewer" || isLoading === "role"}
          >
            <Settings className="mr-2 h-4 w-4" />
            Set as Viewer
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleRemove}
            disabled={isLoading === "remove"}
            className="text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Remove from Team
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
