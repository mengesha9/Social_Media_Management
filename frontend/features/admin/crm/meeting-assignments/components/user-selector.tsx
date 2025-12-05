"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/utils/ui/utils"
import { Loader2, Search } from "lucide-react"
import { useEffect, useState } from "react"

interface User {
  id: string
  fullName: string
  email: string
  type: "user" | "contact"
}

interface UserSelectorProps {
  onSelect: (targets: Array<{ id: string; type: "user" | "contact" }>) => void
  candidateEmails?: string[]
  multiSelect?: boolean
}

export function UserSelector({
  onSelect,
  candidateEmails = [],
  multiSelect = true,
}: UserSelectorProps) {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/admin/users-and-contacts")
      const data = await response.json()
      if (data.success && data.data) {
        setUsers(data.data)
      }
    } catch (error) {
      console.error("Failed to fetch users and contacts:", error)
      // Mock data for development
      setUsers([
        { id: "1", fullName: "John Doe", email: "john.doe@testcompany.com", type: "user" },
        { id: "2", fullName: "Jane Smith", email: "jane.smith@acmecorp.com", type: "contact" },
        { id: "3", fullName: "Bob Johnson", email: "bob@techstartup.io", type: "user" },
      ])
    } finally {
      setLoading(false)
    }
  }

  const filteredUsers = users.filter(
    (user) =>
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const isCandidateEmail = (email: string) => {
    return candidateEmails.some((candidate) => candidate.toLowerCase() === email.toLowerCase())
  }

  const handleUserToggle = (userId: string) => {
    if (multiSelect) {
      const newSelected = new Set(selectedUserIds)
      if (newSelected.has(userId)) {
        newSelected.delete(userId)
      } else {
        newSelected.add(userId)
      }
      setSelectedUserIds(newSelected)
    } else {
      setSelectedUserIds(new Set([userId]))
    }
  }

  const handleAssign = () => {
    const selectedTargets = Array.from(selectedUserIds).map((userId) => {
      const user = users.find((u) => u.id === userId)
      return {
        id: userId,
        type: user?.type || ("user" as "user" | "contact"),
      }
    })

    if (selectedTargets.length > 0) {
      onSelect(selectedTargets)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="text-muted-foreground absolute top-3 left-3 h-4 w-4" />
        <Input
          placeholder="Search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="max-h-60 space-y-2 overflow-y-auto">
        {filteredUsers.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center">No users or contacts found</p>
        ) : (
          filteredUsers.map((user) => {
            const isSelected = selectedUserIds.has(user.id)
            const isCandidate = isCandidateEmail(user.email)

            return (
              <div
                key={user.id}
                className={cn(
                  "cursor-pointer rounded-lg border p-3 transition-colors",
                  isSelected ? "border-primary bg-primary/10" : "hover:bg-accent",
                  isCandidate && "border-green-500 bg-green-50",
                )}
                onClick={() => handleUserToggle(user.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {multiSelect && (
                      <div
                        className={cn(
                          "flex h-4 w-4 items-center justify-center rounded border-2",
                          isSelected ? "bg-primary border-primary text-white" : "border-gray-300",
                        )}
                      >
                        {isSelected && (
                          <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </div>
                    )}
                    <div className="font-medium">{user.fullName}</div>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-1 text-xs",
                      user.type === "user"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-purple-100 text-purple-700",
                    )}
                  >
                    {user.type === "user" ? "User" : "Contact"}
                  </span>
                </div>
                <div className="text-muted-foreground ml-6 text-sm">{user.email}</div>
                {isCandidate && (
                  <div className="mt-1 ml-6 text-xs text-green-600">Matches candidate email</div>
                )}
              </div>
            )
          })
        )}
      </div>

      {selectedUserIds.size > 0 && (
        <div className="bg-muted/50 mb-3 rounded p-2 text-sm">
          <strong>
            {selectedUserIds.size} participant{selectedUserIds.size !== 1 ? "s" : ""} selected
          </strong>
          <div className="mt-1 space-y-1">
            {Array.from(selectedUserIds).map((userId) => {
              const user = users.find((u) => u.id === userId)
              return user ? (
                <div key={userId} className="flex items-center justify-between">
                  <span>{user.fullName}</span>
                  <span className="bg-background rounded px-1 text-xs">{user.type}</span>
                </div>
              ) : null
            })}
          </div>
        </div>
      )}

      <Button className="w-full" onClick={handleAssign} disabled={selectedUserIds.size === 0}>
        Assign to{" "}
        {selectedUserIds.size === 0
          ? "Selected Participants"
          : selectedUserIds.size === 1
            ? "1 Participant"
            : `${selectedUserIds.size} Participants`}
      </Button>
    </div>
  )
}
