"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { trpc } from "@/lib/trpc/client"
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Edit,
  Globe,
  Info,
  Moon,
  Play,
  RefreshCw,
  Save,
  Search,
  Square,
  Users,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

interface UserQuietHours {
  userId: string
  email: string
  quietHoursEnabled: boolean
  quietHoursStart: string
  quietHoursEnd: string
  quietHoursInheritGlobal: boolean
  timezone: string
  ownedAgentCount: number
  managedAgentCount: number
  totalAgentCount: number
  runningOwnedAgentCount: number
  runningManagedAgentCount: number
  totalRunningAgentCount: number
  hasAgency: boolean
}

type SortColumn = "email" | "enabled" | "timezone" | "schedule" | "inheritGlobal" | "agentCount"
type SortDirection = "asc" | "desc"

export default function QuietHoursPanel() {
  const [globalStart, setGlobalStart] = useState("02:00")
  const [globalEnd, setGlobalEnd] = useState("05:00")
  const [users, setUsers] = useState<UserQuietHours[]>([])
  const [isLoadingDefaults, setIsLoadingDefaults] = useState(true)
  const [isLoadingUsers, setIsLoadingUsers] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [editingUser, setEditingUser] = useState<UserQuietHours | null>(null)
  const [editForm, setEditForm] = useState({
    enabled: true,
    start: "02:00",
    end: "05:00",
    inheritGlobal: true,
  })
  const [isSavingUser, setIsSavingUser] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortColumn, setSortColumn] = useState<SortColumn>("email")
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc")
  const [statusFilter, setStatusFilter] = useState<"all" | "enabled" | "disabled">("all")
  const [agentFilter, setAgentFilter] = useState<"all" | "with_agents" | "without_agents">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [confirmAction, setConfirmAction] = useState<{
    type: "stop" | "start"
    user: UserQuietHours
  } | null>(null)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    const loadDefaults = async () => {
      try {
        setIsLoadingDefaults(true)
        const defaults = await trpc.quietHours.getGlobalDefaults.query()
        setGlobalStart(defaults.start)
        setGlobalEnd(defaults.end)
      } catch (error) {
        toast.error("Failed to load global defaults")
        console.error(error)
      } finally {
        setIsLoadingDefaults(false)
      }
    }

    loadDefaults()
  }, [])

  const loadUsers = async () => {
    try {
      setIsLoadingUsers(true)
      const allUsers = await trpc.quietHours.getAllUsersQuietHours.query()
      setUsers(allUsers)
    } catch (error) {
      toast.error("Failed to load users")
      console.error(error)
    } finally {
      setIsLoadingUsers(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  const handleSaveDefaults = async () => {
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/
    if (!timeRegex.test(globalStart) || !timeRegex.test(globalEnd)) {
      toast.error("Invalid time format. Use HH:MM (24-hour format)")
      return
    }

    try {
      setIsSaving(true)
      await trpc.quietHours.updateGlobalDefaults.mutate({
        start: globalStart,
        end: globalEnd,
      })
      toast.success("Global quiet hours updated successfully", {
        description: "All users with global inheritance will be updated",
      })
      await loadUsers()
    } catch (error) {
      toast.error("Failed to update global defaults")
      console.error(error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditUser = (user: UserQuietHours) => {
    setEditingUser(user)
    setEditForm({
      enabled: user.quietHoursEnabled,
      start: user.quietHoursStart,
      end: user.quietHoursEnd,
      inheritGlobal: user.quietHoursInheritGlobal,
    })
  }

  const handleSaveUserSettings = async () => {
    if (!editingUser) return

    try {
      setIsSavingUser(true)
      await trpc.quietHours.updateUserQuietHours.mutate({
        userId: editingUser.userId,
        enabled: editForm.enabled,
        start: editForm.start,
        end: editForm.end,
        inheritGlobal: editForm.inheritGlobal,
      })
      toast.success("User quiet hours updated successfully")
      setEditingUser(null)
      await loadUsers()
    } catch (error) {
      toast.error("Failed to update user settings")
      console.error(error)
    } finally {
      setIsSavingUser(false)
    }
  }

  const handleToggleUserQuietHours = async (userId: string, currentEnabled: boolean) => {
    try {
      await trpc.quietHours.toggleUserQuietHours.mutate({
        userId,
        enabled: !currentEnabled,
      })
      toast.success(`Quiet hours ${!currentEnabled ? "enabled" : "disabled"}`)
      await loadUsers()
    } catch (error) {
      toast.error("Failed to toggle quiet hours")
      console.error(error)
    }
  }

  const handleStopAllAgents = async (user: UserQuietHours) => {
    try {
      const result = await trpc.quietHours.stopAllUserAgents.mutate({ userId: user.userId })
      if (result.stopped === 0) {
        toast.info(`No running agents to stop for ${user.email}`)
      } else {
        toast.success(`Stopped ${result.stopped} agent(s) for ${user.email}`)
        await loadUsers()
      }
      setConfirmAction(null)
    } catch (error) {
      toast.error(`Failed to stop agents for ${user.email}`)
      console.error(error)
    }
  }

  const handleStartAllAgents = async (user: UserQuietHours) => {
    try {
      const result = await trpc.quietHours.startAllUserAgents.mutate({ userId: user.userId })
      if (result.started === 0) {
        toast.info(`No stopped agents to start for ${user.email}`)
      } else {
        toast.success(`Started ${result.started} agent(s) for ${user.email}`)
        await loadUsers()
      }
      setConfirmAction(null)
    } catch (error) {
      toast.error(`Failed to start agents for ${user.email}`)
      console.error(error)
    }
  }

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("asc")
    }
  }

  const SortIcon = ({ column }: { column: SortColumn }) => {
    if (sortColumn !== column) return null
    return sortDirection === "asc" ? (
      <ArrowUp className="ml-1 inline h-3 w-3" />
    ) : (
      <ArrowDown className="ml-1 inline h-3 w-3" />
    )
  }

  const filteredAndSortedUsers = useMemo(() => {
    let filtered = users

    if (searchQuery) {
      filtered = filtered.filter(
        (user) =>
          user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          user.timezone.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    }

    if (statusFilter === "enabled") {
      filtered = filtered.filter((user) => user.quietHoursEnabled)
    } else if (statusFilter === "disabled") {
      filtered = filtered.filter((user) => !user.quietHoursEnabled)
    }

    if (agentFilter === "with_agents") {
      filtered = filtered.filter((user) => user.totalAgentCount > 0)
    } else if (agentFilter === "without_agents") {
      filtered = filtered.filter((user) => user.totalAgentCount === 0)
    }

    const sorted = [...filtered].sort((a, b) => {
      let compareA: string | boolean | number = ""
      let compareB: string | boolean | number = ""

      switch (sortColumn) {
        case "email":
          compareA = a.email
          compareB = b.email
          break
        case "enabled":
          compareA = a.quietHoursEnabled
          compareB = b.quietHoursEnabled
          break
        case "timezone":
          compareA = a.timezone
          compareB = b.timezone
          break
        case "schedule":
          compareA = a.quietHoursStart
          compareB = b.quietHoursStart
          break
        case "inheritGlobal":
          compareA = a.quietHoursInheritGlobal
          compareB = b.quietHoursInheritGlobal
          break
        case "agentCount":
          compareA = a.totalAgentCount
          compareB = b.totalAgentCount
          break
      }

      if (typeof compareA === "boolean" && typeof compareB === "boolean") {
        return sortDirection === "asc"
          ? compareA === compareB
            ? 0
            : compareA
              ? 1
              : -1
          : compareA === compareB
            ? 0
            : compareA
              ? -1
              : 1
      }

      if (typeof compareA === "number" && typeof compareB === "number") {
        return sortDirection === "asc" ? compareA - compareB : compareB - compareA
      }

      if (compareA < compareB) return sortDirection === "asc" ? -1 : 1
      if (compareA > compareB) return sortDirection === "asc" ? 1 : -1
      return 0
    })

    return sorted
  }, [users, searchQuery, statusFilter, agentFilter, sortColumn, sortDirection])

  const enabledCount = users.filter((u) => u.quietHoursEnabled).length
  const totalOwnedAgents = users.reduce((sum, u) => sum + u.ownedAgentCount, 0)
  const totalManagedAgents = users.reduce((sum, u) => sum + u.managedAgentCount, 0)

  const totalPages = Math.ceil(filteredAndSortedUsers.length / pageSize)
  const paginatedUsers = filteredAndSortedUsers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter, agentFilter])

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Globe className="text-muted-foreground h-5 w-5" />
            <CardTitle>Global Quiet Hours Settings</CardTitle>
          </div>
          <CardDescription>
            Configure default quiet hours for all users. Users inheriting global settings will be
            automatically updated.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="global-start" className="flex items-center gap-2">
                <Moon className="h-4 w-4" />
                Quiet Hours Start
              </Label>
              <Input
                id="global-start"
                type="time"
                value={globalStart}
                onChange={(e) => setGlobalStart(e.target.value)}
                disabled={isLoadingDefaults}
                className="font-mono"
              />
              <p className="text-muted-foreground text-xs">
                Time when agents should automatically stop
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="global-end" className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Quiet Hours End
              </Label>
              <Input
                id="global-end"
                type="time"
                value={globalEnd}
                onChange={(e) => setGlobalEnd(e.target.value)}
                disabled={isLoadingDefaults}
                className="font-mono"
              />
              <p className="text-muted-foreground text-xs">
                Time when agents should automatically resume
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button onClick={handleSaveDefaults} disabled={isSaving || isLoadingDefaults}>
              <Save className="mr-2 h-4 w-4" />
              {isSaving ? "Saving..." : "Save Global Defaults"}
            </Button>
          </div>

          <div className="border-border/50 bg-muted/50 rounded-lg border p-4">
            <h4 className="mb-2 text-sm font-medium">How Quiet Hours Work</h4>
            <ul className="text-muted-foreground space-y-1 text-sm">
              <li>• Agents are automatically stopped during quiet hours to save API costs</li>
              <li>
                • Agents auto-resume after quiet hours if they were running before (smart resume)
              </li>
              <li>• Users can manually override by starting agents during quiet hours</li>
              <li>• Quiet hours are timezone-aware based on each user&apos;s timezone</li>
              <li>• QuietHoursService checks every 5 minutes for enforcement</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="text-muted-foreground h-5 w-5" />
                <CardTitle>User Quiet Hours Management</CardTitle>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={loadUsers} disabled={isLoadingUsers}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <Input
                  placeholder="Search by email or timezone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">Status:</span>
                <Button
                  variant={statusFilter === "all" ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter("all")}
                >
                  All
                </Button>
                <Button
                  variant={statusFilter === "enabled" ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter("enabled")}
                >
                  Enabled
                </Button>
                <Button
                  variant={statusFilter === "disabled" ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter("disabled")}
                >
                  Disabled
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-sm">Agents:</span>
              <Button
                variant={agentFilter === "all" ? "primary" : "outline"}
                size="sm"
                onClick={() => setAgentFilter("all")}
              >
                All Users
              </Button>
              <Button
                variant={agentFilter === "with_agents" ? "primary" : "outline"}
                size="sm"
                onClick={() => setAgentFilter("with_agents")}
              >
                With Agents
              </Button>
              <Button
                variant={agentFilter === "without_agents" ? "primary" : "outline"}
                size="sm"
                onClick={() => setAgentFilter("without_agents")}
              >
                Without Agents
              </Button>
            </div>
          </div>

          {isLoadingUsers ? (
            <div className="flex items-center justify-center py-8">
              <div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
            </div>
          ) : filteredAndSortedUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Moon className="text-muted-foreground/50 mb-2 h-12 w-12" />
              <p className="text-muted-foreground text-sm">
                {searchQuery || statusFilter !== "all"
                  ? "No users match your filters"
                  : "No users found"}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("email")}
                      >
                        Email <SortIcon column="email" />
                      </TableHead>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("agentCount")}
                      >
                        Agents <SortIcon column="agentCount" />
                      </TableHead>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("enabled")}
                      >
                        Status <SortIcon column="enabled" />
                      </TableHead>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("timezone")}
                      >
                        Timezone <SortIcon column="timezone" />
                      </TableHead>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("schedule")}
                      >
                        Quiet Hours <SortIcon column="schedule" />
                      </TableHead>
                      <TableHead
                        className="hover:bg-muted/50 cursor-pointer select-none"
                        onClick={() => handleSort("inheritGlobal")}
                      >
                        Type <SortIcon column="inheritGlobal" />
                      </TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedUsers.map((user) => (
                      <TableRow key={user.userId}>
                        <TableCell className="font-medium">{user.email}</TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex items-center gap-2">
                                  <span className="cursor-help tabular-nums">
                                    {user.totalAgentCount > 0 ? (
                                      <span className="font-medium">{user.totalAgentCount}</span>
                                    ) : (
                                      <span className="text-muted-foreground">0</span>
                                    )}
                                  </span>
                                  {user.totalRunningAgentCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-600 dark:text-green-400">
                                      <div className="h-1 w-1 animate-pulse rounded-full bg-green-600 dark:bg-green-400" />
                                      {user.totalRunningAgentCount} running
                                    </span>
                                  )}
                                  <Info className="text-muted-foreground h-3 w-3" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-xs">
                                <div className="space-y-2 text-xs">
                                  <p className="font-semibold">Agent Breakdown:</p>

                                  <div className="space-y-1">
                                    <p>
                                      • <span className="font-medium">{user.ownedAgentCount}</span>{" "}
                                      owned by this user
                                    </p>
                                    {user.runningOwnedAgentCount > 0 && (
                                      <p className="text-muted-foreground ml-4 text-[10px]">
                                        ({user.runningOwnedAgentCount} running)
                                      </p>
                                    )}
                                  </div>

                                  {user.managedAgentCount > 0 && (
                                    <div className="space-y-1">
                                      <p>
                                        •{" "}
                                        <span className="font-medium">
                                          {user.managedAgentCount}
                                        </span>{" "}
                                        managed through agency
                                      </p>
                                      {user.runningManagedAgentCount > 0 && (
                                        <p className="text-muted-foreground ml-4 text-[10px]">
                                          ({user.runningManagedAgentCount} running)
                                        </p>
                                      )}
                                      <p className="text-muted-foreground ml-3 text-[10px] italic">
                                        (Client agents in agency buckets)
                                      </p>
                                    </div>
                                  )}

                                  {user.hasAgency && user.managedAgentCount === 0 && (
                                    <p className="text-muted-foreground mt-1 text-[10px] italic">
                                      This user is part of an agency. Agents added to agency buckets
                                      will appear here.
                                    </p>
                                  )}

                                  <div className="bg-muted/50 mt-2 rounded p-1.5">
                                    <p className="text-[10px] font-medium">
                                      Quiet hours will apply to all{" "}
                                      <span className="font-bold">{user.totalAgentCount}</span>{" "}
                                      agents
                                      {user.totalRunningAgentCount > 0 && (
                                        <span className="text-green-600 dark:text-green-400">
                                          {" "}
                                          ({user.totalRunningAgentCount} currently running)
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          {user.quietHoursEnabled ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-1 text-xs font-medium text-green-600 dark:text-green-400">
                              <div className="h-1.5 w-1.5 rounded-full bg-green-600 dark:bg-green-400" />
                              Enabled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-500/10 px-2 py-1 text-xs font-medium text-gray-600 dark:text-gray-400">
                              <div className="h-1.5 w-1.5 rounded-full bg-gray-600 dark:bg-gray-400" />
                              Disabled
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{user.timezone}</TableCell>
                        <TableCell className="font-mono text-sm">
                          {user.quietHoursStart} - {user.quietHoursEnd}
                        </TableCell>
                        <TableCell>
                          {user.quietHoursInheritGlobal ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                              <Globe className="h-3 w-3" />
                              Global
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2 py-1 text-xs font-medium text-purple-600 dark:text-purple-400">
                              <Edit className="h-3 w-3" />
                              Custom
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditUser(user)}
                              title="Edit quiet hours settings"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmAction({ type: "stop", user })}
                              disabled={user.totalRunningAgentCount === 0}
                              title={
                                user.totalRunningAgentCount === 0
                                  ? "No running agents"
                                  : `Stop all ${user.totalRunningAgentCount} running agent(s)`
                              }
                            >
                              <Square className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmAction({ type: "start", user })}
                              disabled={
                                user.totalAgentCount === 0 ||
                                user.totalRunningAgentCount === user.totalAgentCount
                              }
                              title={
                                user.totalAgentCount === 0
                                  ? "No agents"
                                  : user.totalRunningAgentCount === user.totalAgentCount
                                    ? "All agents running"
                                    : `Start all ${user.totalAgentCount - user.totalRunningAgentCount} stopped agent(s)`
                              }
                            >
                              <Play className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <div className="text-muted-foreground text-sm">
                  Showing {(currentPage - 1) * pageSize + 1} to{" "}
                  {Math.min(currentPage * pageSize, filteredAndSortedUsers.length)} of{" "}
                  {filteredAndSortedUsers.length} users
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm">
                    Page {currentPage} of {totalPages || 1}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || totalPages === 0}
                  >
                    Next
                  </Button>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value))
                      setCurrentPage(1)
                    }}
                    className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus:ring-ring ml-2 h-9 rounded-md border px-3 py-1 text-sm focus:ring-2 focus:ring-offset-2 focus:outline-none"
                  >
                    <option value="10">10 per page</option>
                    <option value="25">25 per page</option>
                    <option value="50">50 per page</option>
                    <option value="100">100 per page</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User Quiet Hours</DialogTitle>
            <DialogDescription>
              Configure quiet hours settings for {editingUser?.email}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-enabled">Enable Quiet Hours</Label>
              <Switch
                id="edit-enabled"
                checked={editForm.enabled}
                onCheckedChange={(checked) => setEditForm({ ...editForm, enabled: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="edit-inherit">Use Global Defaults</Label>
              <Switch
                id="edit-inherit"
                checked={editForm.inheritGlobal}
                onCheckedChange={(checked) => setEditForm({ ...editForm, inheritGlobal: checked })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="edit-start">Start Time</Label>
                <Input
                  id="edit-start"
                  type="time"
                  value={editForm.start}
                  onChange={(e) => setEditForm({ ...editForm, start: e.target.value })}
                  disabled={editForm.inheritGlobal}
                  className="font-mono"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-end">End Time</Label>
                <Input
                  id="edit-end"
                  type="time"
                  value={editForm.end}
                  onChange={(e) => setEditForm({ ...editForm, end: e.target.value })}
                  disabled={editForm.inheritGlobal}
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUserSettings} disabled={isSavingUser}>
              {isSavingUser ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.type === "stop" ? "Stop All Agents" : "Start All Agents"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.type === "stop" ? (
                <>
                  This will immediately stop all{" "}
                  <span className="font-semibold">
                    {confirmAction.user.totalRunningAgentCount} running agent(s)
                  </span>{" "}
                  for <span className="font-semibold">{confirmAction.user.email}</span>.
                  <br />
                  <br />
                  The agents will remain stopped until manually restarted or automatically resumed
                  after quiet hours (if configured).
                </>
              ) : (
                <>
                  This will immediately start all{" "}
                  <span className="font-semibold">
                    {confirmAction &&
                      confirmAction.user.totalAgentCount -
                        confirmAction.user.totalRunningAgentCount}{" "}
                    stopped agent(s)
                  </span>{" "}
                  for <span className="font-semibold">{confirmAction?.user.email}</span>.
                  <br />
                  <br />
                  Make sure the user has sufficient API credits and plan limits to run these agents.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmAction) {
                  if (confirmAction.type === "stop") {
                    handleStopAllAgents(confirmAction.user)
                  } else {
                    handleStartAllAgents(confirmAction.user)
                  }
                }
              }}
            >
              {confirmAction?.type === "stop" ? "Stop All Agents" : "Start All Agents"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
