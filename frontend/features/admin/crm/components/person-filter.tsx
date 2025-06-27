"use client"
import React from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { InferSelectModel } from "@squib/db"
import { firefliesUsersTable } from "@squib/db"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"

type FirefliesUser = InferSelectModel<typeof firefliesUsersTable>

interface PersonFilterProps {
  users: FirefliesUser[]
  selectedUserId: string | null
  onUserSelect: (userId: string | null) => void
  loading?: boolean
}

export default function PersonFilter({ 
  users, 
  selectedUserId, 
  onUserSelect, 
  loading = false 
}: PersonFilterProps) {
  const selectedUser = users.find(user => user.userId === selectedUserId)

  return (
    <div className="flex items-center gap-3 p-4 bg-card rounded-lg border shadow-sm">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-foreground-secondary whitespace-nowrap">
          Filter by Person:
        </label>
        <Select
          value={selectedUserId || "all"}
          onValueChange={(value) => onUserSelect(value === "all" ? null : value)}
          disabled={loading}
        >
          <SelectTrigger className="w-[250px]">
            <SelectValue placeholder="Select a person..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              <div className="flex items-center gap-2">
                <span className="font-medium">All Users</span>
                <span className="text-xs text-muted-foreground">({users.length} people)</span>
              </div>
            </SelectItem>
            {users.map((user) => (
              <SelectItem key={user.userId} value={user.userId}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">
                    {user.name || user.email || user.userId}
                  </span>
                  {user.email && user.name && (
                    <span className="text-xs text-muted-foreground">({user.email})</span>
                  )}
                  {user.isAdmin && (
                    <span className="text-xs bg-primary-background text-primary-foreground px-1.5 py-0.5 rounded">
                      Admin
                    </span>
                  )}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedUserId && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onUserSelect(null)}
          className="h-8 px-2 align-middle justify-center"
          disabled={loading}
        >
          <X className="h-3 w-3 mr-1" />
          Clear
        </Button>
      )}

      {selectedUser && (
        <div className="text-sm text-muted-foreground">
          Showing data for: <span className="font-medium">{selectedUser.name || selectedUser.email || selectedUser.userId}</span>
        </div>
      )}

      {loading && (
            <div className="text-sm text-primary-foreground">Loading...</div>
      )}
    </div>
  )
} 