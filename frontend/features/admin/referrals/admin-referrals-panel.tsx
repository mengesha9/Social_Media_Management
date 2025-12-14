"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { expressFetch } from "@/lib/express/express-fetch"
import { toast } from "@/utils/toast"
import { format } from "date-fns"
import {
  CalendarIcon,
  CalendarXIcon,
  CheckCircle2,
  Clock,
  Download,
  Edit,
  RefreshCw,
  Save,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

interface Referral {
  id: string
  status: "signup" | "verified" | "activated"
  referredName: string | null
  referredEmail: string | null
  signupAt: string | null
  verifiedAt: string | null
  activatedAt: string | null
  notes: string | null
  adminOverride: boolean
  referrer: {
    id: string
    fullName: string
    email: string
  }
  referredUser: {
    id: string
    fullName: string
    email: string
  } | null
  rewards: Array<{
    id: string
    rewardType: "credit" | "cash" | "discount"
    rewardAmount: string | null
    rewardDescription: string
    status: "pending" | "earned" | "paid" | "cancelled"
  }>
}

export default function AdminReferralsPanel() {
  const [referrals, setReferrals] = useState<Referral[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [referrerFilter, setReferrerFilter] = useState<string>("all")
  const [tierFilter, setTierFilter] = useState<string>("all")
  const [startDateFilter, setStartDateFilter] = useState<Date | undefined>(undefined)
  const [endDateFilter, setEndDateFilter] = useState<Date | undefined>(undefined)
  const [referrers, setReferrers] = useState<
    Array<{ id: string; fullName: string; email: string }>
  >([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<any>({})
  const [activatingId, setActivatingId] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date())
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const isVisibleRef = useRef(true)

  // Load referrers list for filter dropdown
  useEffect(() => {
    const fetchReferrers = async () => {
      try {
        const response = await fetch("/api/admin/users")
        const data = await response.json()
        if (data.success && data.data) {
          setReferrers(data.data)
        }
      } catch (error) {
        console.error("Failed to fetch referrers:", error)
      }
    }
    fetchReferrers()
  }, [])

  const loadReferrals = async (isRefresh = false) => {
    if (!isRefresh) {
      setLoading(true)
    } else {
      setIsRefreshing(true)
    }

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "25",
      })

      if (statusFilter !== "all") {
        params.append("status", statusFilter)
      }

      if (referrerFilter !== "all") {
        params.append("referrerId", referrerFilter)
      }

      if (startDateFilter) {
        // Format date as YYYY-MM-DD for backend
        params.append("startDate", format(startDateFilter, "yyyy-MM-dd"))
      }

      if (endDateFilter) {
        // Format date as YYYY-MM-DD for backend
        params.append("endDate", format(endDateFilter, "yyyy-MM-dd"))
      }

      if (tierFilter !== "all") {
        params.append("tier", tierFilter)
      }

      const url = `/referrals/admin/all?${params.toString()}`
      console.log("Loading referrals with filters:", {
        statusFilter,
        referrerFilter,
        tierFilter,
        startDateFilter,
        endDateFilter,
        page,
        url,
      })

      // Use callExpress directly to get the full response including pagination
      const { callExpress } = await import("@/lib/express/express-fetch")
      const response = await callExpress(url, {
        method: "GET",
      })

      if (response.ok) {
        const json = await response.json()
        // API returns { success: true, data: referrals[], pagination: {...} }
        if (json.success && json.data && Array.isArray(json.data)) {
          setReferrals(json.data)
          setTotalPages(json.pagination?.totalPages || 1)
          setError(null)
          setLastUpdated(new Date())
        } else {
          if (!isRefresh) {
            setError("Invalid response format from server")
          }
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
        if (!isRefresh) {
          setError(errorData.error || `HTTP ${response.status}`)
        }
      }
    } catch (error) {
      console.error("Error loading referrals:", error)
      if (!isRefresh) {
        setError("Network error. Please check your connection and try again.")
      }
      // Don't show error for refresh failures to avoid disrupting UX
    } finally {
      setLoading(false)
      if (isRefresh) {
        setIsRefreshing(false)
      }
    }
  }

  useEffect(() => {
    // Reset to page 1 when filters change
    if (page !== 1) {
      setPage(1)
    } else {
      loadReferrals()
    }
  }, [statusFilter, referrerFilter, tierFilter, startDateFilter, endDateFilter])

  useEffect(() => {
    loadReferrals()
  }, [page])

  // Set up polling for real-time updates
  useEffect(() => {
    // Set up page visibility detection
    const handleVisibilityChange = () => {
      isVisibleRef.current = !document.hidden

      if (document.hidden) {
        // Page is hidden, clear interval
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
          intervalRef.current = null
        }
      } else {
        // Page is visible, restart polling
        if (!intervalRef.current && !editingId) {
          intervalRef.current = setInterval(() => {
            if (isVisibleRef.current && !loading && !editingId) {
              loadReferrals(true)
            }
          }, 10000) // Poll every 10 seconds for admin
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    // Start initial polling if page is visible and not editing
    if (!document.hidden && !editingId) {
      intervalRef.current = setInterval(() => {
        if (isVisibleRef.current && !loading && !editingId) {
          loadReferrals(true)
        }
      }, 10000) // Poll every 10 seconds for admin
    }

    // Cleanup on unmount
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [loading, editingId])

  // Pause polling when editing
  useEffect(() => {
    if (editingId && intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    } else if (!editingId && !document.hidden && !intervalRef.current) {
      intervalRef.current = setInterval(() => {
        if (isVisibleRef.current && !loading && !editingId) {
          loadReferrals(true)
        }
      }, 10000)
    }
  }, [editingId, loading])

  const handleEdit = (referral: Referral) => {
    setEditingId(referral.id)
    setEditForm({
      status: referral.status,
      notes: referral.notes || "",
      adminOverride: referral.adminOverride,
    })
  }

  const handleSave = async (referralId: string) => {
    try {
      await expressFetch(`/referrals/admin/${referralId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(editForm),
      })

      setEditingId(null)
      loadReferrals()
    } catch (error) {
      console.error("Error updating referral:", error)
    }
  }

  const handleUpdateReward = async (rewardId: string, status: string) => {
    try {
      await expressFetch(`/referrals/admin/rewards/${rewardId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      })

      loadReferrals()
    } catch (error) {
      console.error("Error updating reward:", error)
    }
  }

  const handleTriggerActivation = async (referredUserId: string) => {
    if (!referredUserId) {
      toast({
        title: "Error",
        description: "No user ID found for this referral",
        variant: "destructive",
      })
      return
    }

    setActivatingId(referredUserId)
    try {
      const { callExpress } = await import("@/lib/express/express-fetch")
      const response = await callExpress(`/referrals/admin/trigger-activation/${referredUserId}`, {
        method: "POST",
      })

      if (response.ok) {
        const result = await response.json()
        if (result.success && result.activated) {
          toast({
            title: "Success",
            description: result.message || "Referral activated successfully!",
          })
          loadReferrals()
        } else {
          toast({
            title: "Activation Check",
            description: result.message || "Activation requirements not met",
            variant: result.activated ? "default" : "destructive",
          })
          loadReferrals()
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
        toast({
          title: "Error",
          description: errorData.error || "Failed to trigger activation",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error triggering activation:", error)
      toast({
        title: "Error",
        description: "Network error. Please check your connection and try again.",
        variant: "destructive",
      })
    } finally {
      setActivatingId(null)
    }
  }

  const handleExport = async () => {
    try {
      // Use callExpress for authenticated request, then handle blob response
      const { callExpress } = await import("@/lib/express/express-fetch")
      const response = await callExpress("/referrals/admin/export", {
        method: "GET",
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `referrals-export-${new Date().toISOString().split("T")[0]}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        console.error("Export failed:", response.statusText)
      }
    } catch (error) {
      console.error("Error exporting referrals:", error)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "signup":
        return (
          <span
            role="status"
            aria-label="Referral status: Signed Up"
            className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800"
          >
            <Clock className="size-3" aria-hidden="true" />
            Signed Up
          </span>
        )
      case "verified":
        return (
          <span
            role="status"
            aria-label="Referral status: Verified"
            className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800"
          >
            <Clock className="size-3" aria-hidden="true" />
            Verified
          </span>
        )
      case "activated":
        return (
          <span
            role="status"
            aria-label="Referral status: Activated"
            className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800"
          >
            <CheckCircle2 className="size-3" aria-hidden="true" />
            Activated
          </span>
        )
      default:
        return (
          <span role="status" aria-label={`Referral status: ${status}`}>
            {status}
          </span>
        )
    }
  }

  if (loading && referrals.length === 0) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="bg-muted h-32 rounded-lg" />
        <div className="bg-muted h-96 rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-foreground text-3xl font-bold">Referral Management</h1>
            <p className="text-muted-foreground mt-2">
              Manage all referrals, update statuses, and process rewards
            </p>
          </div>
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            {isRefreshing && <RefreshCw className="size-4 animate-spin" aria-hidden="true" />}
            <span>Last updated: {lastUpdated.toLocaleTimeString()}</span>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters & Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Filters & Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label>Filter by Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="signup">Signed Up</SelectItem>
                    <SelectItem value="verified">Verified</SelectItem>
                    <SelectItem value="activated">Activated</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>Filter by Referrer</Label>
                <Select value={referrerFilter} onValueChange={setReferrerFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Referrers" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Referrers</SelectItem>
                    {referrers.map((referrer) => (
                      <SelectItem key={referrer.id} value={referrer.id}>
                        {referrer.fullName || referrer.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>Filter by Tier</Label>
                <Select value={tierFilter} onValueChange={setTierFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Tiers" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Tiers</SelectItem>
                    <SelectItem value="tier_1">Tier 1 (1-3 referrals)</SelectItem>
                    <SelectItem value="tier_2">Tier 2 (4-9 referrals)</SelectItem>
                    <SelectItem value="tier_3">Tier 3 (10+ referrals)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleExport}
                variant="outline"
                className="gap-2"
                aria-label="Export referrals to CSV file"
              >
                <Download className="size-4" aria-hidden="true" />
                Export CSV
              </Button>
            </div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label>Start Date</Label>
                <div className="flex w-full items-center gap-1">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="data-[empty=true]:text-muted-foreground w-full justify-start truncate rounded-sm text-left font-normal"
                        data-empty={!startDateFilter}
                      >
                        <CalendarIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {startDateFilter ? format(startDateFilter, "PPP") : "Pick a date"}
                        </span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-fit p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={startDateFilter}
                        onSelect={(date) => {
                          if (date) {
                            // Set to start of day
                            date.setHours(0, 0, 0, 0)
                            // If end date is set and this date is after it, clear end date
                            if (endDateFilter && date > endDateFilter) {
                              setEndDateFilter(undefined)
                            }
                          }
                          setStartDateFilter(date)
                        }}
                        disabled={(date) => {
                          // Disable dates after end date if end date is set
                          if (endDateFilter) {
                            return date > endDateFilter
                          }
                          return false
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        className="shrink-0 rounded-sm"
                        size="icon"
                        onClick={() => setStartDateFilter(undefined)}
                        disabled={!startDateFilter}
                      >
                        <CalendarXIcon className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent variant="outline">Clear start date</TooltipContent>
                  </Tooltip>
                </div>
              </div>
              <div className="flex-1">
                <Label>End Date</Label>
                <div className="flex w-full items-center gap-1">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="data-[empty=true]:text-muted-foreground w-full justify-start truncate rounded-sm text-left font-normal"
                        data-empty={!endDateFilter}
                      >
                        <CalendarIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {endDateFilter ? format(endDateFilter, "PPP") : "Pick a date"}
                        </span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-fit p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={endDateFilter}
                        onSelect={(date) => {
                          if (date) {
                            // Set to end of day
                            date.setHours(23, 59, 59, 999)
                            // If start date is set and this date is before it, clear start date
                            if (startDateFilter && date < startDateFilter) {
                              setStartDateFilter(undefined)
                            }
                          }
                          setEndDateFilter(date)
                        }}
                        disabled={(date) => {
                          // Disable dates before start date if start date is set
                          if (startDateFilter) {
                            return date < startDateFilter
                          }
                          return false
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        className="shrink-0 rounded-sm"
                        size="icon"
                        onClick={() => setEndDateFilter(undefined)}
                        disabled={!endDateFilter}
                      >
                        <CalendarXIcon className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent variant="outline">Clear end date</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Referrals Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Referrals</CardTitle>
          <CardDescription>Total: {referrals.length} referrals on this page</CardDescription>
        </CardHeader>
        <CardContent>
          {referrals.length === 0 ? (
            <Alert>
              <AlertDescription>No referrals found matching the selected filters.</AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Referrer</TableHead>
                      <TableHead>Referred Agency</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Rewards</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {referrals.map((referral) => {
                      const isEditing = editingId === referral.id

                      return (
                        <TableRow key={referral.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{referral.referrer.fullName}</div>
                              <div className="text-muted-foreground text-sm">
                                {referral.referrer.email}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {referral.referredUser?.fullName ||
                                  referral.referredName ||
                                  "Pending"}
                              </div>
                              <div className="text-muted-foreground text-sm">
                                {referral.referredUser?.email || referral.referredEmail}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Select
                                value={editForm.status}
                                onValueChange={(value) =>
                                  setEditForm({ ...editForm, status: value })
                                }
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="signup">Signup</SelectItem>
                                  <SelectItem value="verified">Verified</SelectItem>
                                  <SelectItem value="activated">Activated</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              getStatusBadge(referral.status)
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>
                                Signup:{" "}
                                {referral.signupAt
                                  ? new Date(referral.signupAt).toLocaleDateString()
                                  : "—"}
                              </div>
                              {referral.verifiedAt && (
                                <div>
                                  Verified: {new Date(referral.verifiedAt).toLocaleDateString()}
                                </div>
                              )}
                              {referral.activatedAt && (
                                <div>
                                  Activated: {new Date(referral.activatedAt).toLocaleDateString()}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {referral.rewards.length > 0 ? (
                              <div className="space-y-1 text-sm">
                                {(() => {
                                  // Aggregate rewards by status (only earned and pending)
                                  const rewardsByStatus = {
                                    earned: referral.rewards.filter((r) => r.status === "earned"),
                                    pending: referral.rewards.filter((r) => r.status === "pending"),
                                  }

                                  // Only count activation rewards (non-zero, non-verification)
                                  // Verification rewards are $0.00 and shouldn't be counted
                                  const activationRewardsEarned = rewardsByStatus.earned.filter(
                                    (r) => {
                                      const isVerificationReward =
                                        r.rewardDescription
                                          .toLowerCase()
                                          .includes("verification") ||
                                        Number(r.rewardAmount || 0) === 0
                                      return (
                                        !isVerificationReward && Number(r.rewardAmount || 0) > 0
                                      )
                                    },
                                  )

                                  const totals = {
                                    earned: activationRewardsEarned.reduce(
                                      (sum, r) => sum + Number(r.rewardAmount || 0),
                                      0,
                                    ),
                                    pending: rewardsByStatus.pending.reduce(
                                      (sum, r) => sum + Number(r.rewardAmount || 0),
                                      0,
                                    ),
                                  }

                                  return (
                                    <div className="space-y-0.5">
                                      {totals.earned > 0 && (
                                        <div>
                                          <span className="text-muted-foreground">Earned: </span>
                                          <span className="font-medium">
                                            ${totals.earned.toFixed(2)}
                                          </span>
                                        </div>
                                      )}
                                      {totals.pending > 0 && (
                                        <div>
                                          <span className="text-muted-foreground">Pending: </span>
                                          <span className="font-medium">
                                            ${totals.pending.toFixed(2)}
                                          </span>
                                        </div>
                                      )}
                                      {totals.earned === 0 && totals.pending === 0 && (
                                        <div className="text-muted-foreground">—</div>
                                      )}
                                    </div>
                                  )
                                })()}
                              </div>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleSave(referral.id)}
                                  aria-label="Save referral changes"
                                >
                                  <Save className="size-4" aria-hidden="true" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingId(null)}
                                  aria-label="Cancel editing referral"
                                >
                                  <X className="size-4" aria-hidden="true" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleEdit(referral)}
                                  aria-label={`Edit referral for ${referral.referredUser?.fullName || referral.referredName || "pending user"}`}
                                >
                                  <Edit className="size-4" aria-hidden="true" />
                                </Button>
                                {referral.status !== "activated" && referral.referredUser?.id && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      handleTriggerActivation(referral.referredUser!.id)
                                    }
                                    disabled={activatingId === referral.referredUser!.id}
                                    aria-label={`Check activation for ${referral.referredUser?.fullName || referral.referredName || "pending user"}`}
                                  >
                                    <RefreshCw
                                      className={`size-4 ${activatingId === referral.referredUser!.id ? "animate-spin" : ""}`}
                                      aria-hidden="true"
                                    />
                                  </Button>
                                )}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="mt-4 flex items-center justify-between">
                <div className="text-muted-foreground text-sm">
                  Page {page} of {totalPages}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page + 1)}
                    disabled={page === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit Form (when editing) */}
      {editingId && (
        <Card>
          <CardHeader>
            <CardTitle>Edit Referral Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label>Admin Notes</Label>
                <Textarea
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  placeholder="Add notes about this referral..."
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
