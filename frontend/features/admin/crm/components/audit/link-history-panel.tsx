"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getLinkHistory, unlinkContacts } from "@/fetches/crm/contactLinking"
import { Calendar, Clock, MessageSquare, RefreshCw, Trash2, User } from "lucide-react"
import { useEffect, useState } from "react"

interface LinkHistoryPanelProps {
  adminUserId: string
  onUnlinkSuccess?: () => void
}

interface LinkHistoryEntry {
  id: string
  primaryContactType: string
  primaryContactId: string
  linkedContactType: string
  linkedContactId: string
  createdAt: string
  createdBy: string
  notes: string | null
  createdByUser?: {
    fullName: string
    email: string
  }
}

export default function LinkHistoryPanel({ adminUserId, onUnlinkSuccess }: LinkHistoryPanelProps) {
  const [linkHistory, setLinkHistory] = useState<LinkHistoryEntry[]>([])
  const [filteredHistory, setFilteredHistory] = useState<LinkHistoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [contactTypeFilter, setContactTypeFilter] = useState<string>("all")
  const [timeFilter, setTimeFilter] = useState<string>("all")

  useEffect(() => {
    loadLinkHistory()
  }, [])

  useEffect(() => {
    filterHistory()
  }, [linkHistory, searchTerm, contactTypeFilter, timeFilter])

  const loadLinkHistory = async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await getLinkHistory(100)

      if (response.error) {
        setError(response.error)
        setLinkHistory([])
      } else {
        setLinkHistory(response.data || [])
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to load link history")
      setLinkHistory([])
    } finally {
      setLoading(false)
    }
  }

  const filterHistory = () => {
    let filtered = [...linkHistory]

    // Search filter
    if (searchTerm) {
      const search = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (link) =>
          link.createdByUser?.fullName.toLowerCase().includes(search) ||
          link.createdByUser?.email.toLowerCase().includes(search) ||
          link.notes?.toLowerCase().includes(search) ||
          getContactTypeLabel(link.primaryContactType).toLowerCase().includes(search) ||
          getContactTypeLabel(link.linkedContactType).toLowerCase().includes(search),
      )
    }

    // Contact type filter
    if (contactTypeFilter !== "all") {
      filtered = filtered.filter(
        (link) =>
          link.primaryContactType === contactTypeFilter ||
          link.linkedContactType === contactTypeFilter,
      )
    }

    // Time filter
    if (timeFilter !== "all") {
      const now = new Date()
      const filterDate = new Date()

      switch (timeFilter) {
        case "today":
          filterDate.setHours(0, 0, 0, 0)
          break
        case "week":
          filterDate.setDate(now.getDate() - 7)
          break
        case "month":
          filterDate.setMonth(now.getMonth() - 1)
          break
      }

      if (timeFilter !== "all") {
        filtered = filtered.filter((link) => new Date(link.createdAt) >= filterDate)
      }
    }

    setFilteredHistory(filtered)
  }

  const handleUnlink = async (linkId: string) => {
    setUnlinkingId(linkId)

    try {
      const response = await unlinkContacts(linkId, adminUserId)

      if (response.success) {
        // Remove the unlinked entry from local state
        setLinkHistory((prev) => prev.filter((link) => link.id !== linkId))
        onUnlinkSuccess?.()
      } else {
        setError(response.error || "Failed to unlink contacts")
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to unlink contacts")
    } finally {
      setUnlinkingId(null)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const getRelativeTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor(diffMs / (1000 * 60))

    if (diffDays > 0) {
      return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`
    } else if (diffHours > 0) {
      return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`
    } else if (diffMinutes > 0) {
      return `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`
    } else {
      return "Just now"
    }
  }

  const getContactTypeColor = (type: string) => {
    switch (type) {
      case "crm":
        return "bg-blue-100 text-blue-800"
      case "user":
        return "bg-green-100 text-green-800"
      case "inbound":
        return "bg-purple-100 text-purple-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getContactTypeLabel = (type: string) => {
    switch (type) {
      case "crm":
        return "CRM Contact"
      case "user":
        return "Platform User"
      case "inbound":
        return "Inbound Contact"
      default:
        return type
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Contact Link History
            </CardTitle>
            <CardDescription>
              Complete audit trail of all contact linking activities
            </CardDescription>
          </div>
          <Button onClick={loadLinkHistory} disabled={loading} variant="outline" size="sm">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Error Display */}
        {error && (
          <Alert className="border-red-200 bg-red-50">
            <AlertDescription className="text-red-800">{error}</AlertDescription>
          </Alert>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <div className="min-w-60 flex-1">
            <Input
              placeholder="Search by admin, notes, or contact type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={contactTypeFilter} onValueChange={setContactTypeFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Contact Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Contact Types</SelectItem>
              <SelectItem value="crm">CRM Contacts</SelectItem>
              <SelectItem value="user">Platform Users</SelectItem>
              <SelectItem value="inbound">Inbound Contacts</SelectItem>
            </SelectContent>
          </Select>
          <Select value={timeFilter} onValueChange={setTimeFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Time Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">Past Week</SelectItem>
              <SelectItem value="month">Past Month</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Statistics */}
        <div className="bg-muted grid grid-cols-2 gap-4 rounded-lg p-4">
          <div className="text-center">
            <div className="text-2xl font-bold">{linkHistory.length}</div>
            <div className="text-muted-foreground text-sm">Total Links</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold">{filteredHistory.length}</div>
            <div className="text-muted-foreground text-sm">Filtered Results</div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="py-8 text-center">
            <div className="border-primary mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-t-transparent" />
            <p>Loading link history...</p>
          </div>
        )}

        {/* Link History Entries */}
        {!loading && filteredHistory.length > 0 && (
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {filteredHistory.map((link) => (
              <div key={link.id} className="space-y-3 rounded-lg border p-4">
                {/* Link Summary */}
                <div className="flex items-center justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleUnlink(link.id)}
                    disabled={unlinkingId === link.id}
                  >
                    {unlinkingId === link.id ? (
                      <div className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                  </Button>
                </div>

                {/* Admin and Time Info */}
                <div className="text-muted-foreground flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {link.createdByUser?.fullName || "Unknown Admin"}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {getRelativeTime(link.createdAt)}
                  </div>
                  <div className="text-xs">{formatDate(link.createdAt)}</div>
                </div>

                {/* Notes */}
                {link.notes && (
                  <div className="flex items-start gap-2 text-sm">
                    <MessageSquare className="text-muted-foreground mt-1 h-3 w-3 flex-shrink-0" />
                    <span className="text-muted-foreground italic">"{link.notes}"</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredHistory.length === 0 && linkHistory.length === 0 && (
          <div className="text-muted-foreground py-8 text-center">
            <Calendar className="mx-auto mb-3 h-12 w-12 opacity-50" />
            <p>No contact links have been created yet</p>
            <p className="text-sm">
              Link history will appear here when admins start linking contacts
            </p>
          </div>
        )}

        {/* No Filtered Results */}
        {!loading && filteredHistory.length === 0 && linkHistory.length > 0 && (
          <div className="text-muted-foreground py-8 text-center">
            <p>No results match your current filters</p>
            <p className="text-sm">Try adjusting the search term or filters</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
