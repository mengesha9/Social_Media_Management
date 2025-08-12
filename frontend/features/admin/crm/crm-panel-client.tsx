"use client"

import React, { useState, useCallback, useMemo } from "react"
import { getCRMDashboardDataClient } from "@/fetches/crm/getCRMDashboardData"
import {
  getFirefliesAnalyticsClient,
  type FirefliesAnalyticsData,
} from "@/fetches/admin/getFirefliesAnalyticsClient"
import { getMeetingTypes, type MeetingType } from "@/fetches/crm/getMeetingTypes"
import type { CRMContact, CRMStats } from "@/types/crm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RefreshCw, Calendar, User, Link2 } from "lucide-react"
import ContactDetailModal from "./components/modals/contact-detail-modal"
import ContactFilter from "./components/filters/contact-filter"
import { IndividualPersonPage } from "./views/individual-profile/index"
import UnifiedContactView from "./views/unified-contact-view"
import LinkHistoryPanel from "./components/audit/link-history-panel"
import { type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"
import { UserInfo } from "@/types/user"

// Lazy load these components to improve initial load
const LazyMeetingAssignmentsPanel = React.lazy(() =>
  import("./meeting-assignments/meeting-assignments-panel").then((m) => ({
    default: m.MeetingAssignmentsPanel,
  })),
)

interface CRMPanelClientProps {
  initialContacts: CRMContact[] | null
  initialStats: CRMStats | null
  initialAnalyticsData: FirefliesAnalyticsData | null
  analyticsError: string | null
  error: string | null
  user: UserInfo
}

type ViewMode = "crm" | "analytics" | "personal" | "individual" | "assignments" | "unified"

// Component skeleton for lazy loaded components
function ComponentSkeleton({ height = "h-64" }: { height?: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="bg-muted h-6 w-48 animate-pulse rounded" />
      </CardHeader>
      <CardContent>
        <div className={`${height} bg-muted animate-pulse rounded`} />
      </CardContent>
    </Card>
  )
}

export default function CRMPanelClient({
  initialContacts,
  initialStats,
  initialAnalyticsData,
  analyticsError,
  error,
  user,
}: CRMPanelClientProps) {
  const [contacts, setContacts] = useState<CRMContact[] | null>(initialContacts)
  const [stats, setStats] = useState<CRMStats | null>(initialStats)
  const [analyticsData, setAnalyticsData] = useState<FirefliesAnalyticsData | null>(
    initialAnalyticsData,
  )
  const [loading, setLoading] = useState(false)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("individual")
  const [selectedContact, setSelectedContact] = useState<CRMContact | null>(null)
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([])
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [filteredContact, setFilteredContact] = useState<CRMContact | null>(null)
  const [unifiedContact, setUnifiedContact] = useState<UnifiedSearchResult | null>(null)
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  })

  // Lazy load analytics data when switching to analytics views
  const loadAnalyticsData = useCallback(async () => {
    if (analyticsData || analyticsLoading) return

    setAnalyticsLoading(true)
    try {
      const result = await getFirefliesAnalyticsClient(dateRange.start, dateRange.end)
      if (result.data) {
        setAnalyticsData(result.data)
      }
    } catch (error) {
    } finally {
      setAnalyticsLoading(false)
    }
  }, [analyticsData, analyticsLoading, dateRange])

  // Handle view mode changes with lazy loading
  const handleViewModeChange = useCallback(
    async (newMode: ViewMode) => {
      setViewMode(newMode)

      // Lazy load analytics data when needed
      if ((newMode === "analytics" || newMode === "personal") && !analyticsData) {
        await loadAnalyticsData()
      }
    },
    [analyticsData, loadAnalyticsData],
  )

  // Load meeting types
  const loadMeetingTypes = useCallback(async () => {
    try {
      const result = await getMeetingTypes()
      if (result.data) {
        setMeetingTypes(result.data)
      }
    } catch (error) {
    }
  }, [])

  // Optimized refresh with combined API call
  const handleRefresh = useCallback(async () => {
    setLoading(true)
    try {
      const dashboardPromise = getCRMDashboardDataClient()
      const meetingTypesPromise = getMeetingTypes()

      const promises: Promise<any>[] = [dashboardPromise, meetingTypesPromise]

      if (viewMode === "analytics" || viewMode === "personal") {
        promises.push(getFirefliesAnalyticsClient(dateRange.start, dateRange.end))
      }

      const results = await Promise.all(promises)
      const [dashboardResult, meetingTypesResult, analyticsResult] = results

      if (dashboardResult.data) {
        if (dashboardResult.data.contacts) {
          setContacts(dashboardResult.data.contacts)
        }
        if (dashboardResult.data.stats) {
          setStats(dashboardResult.data.stats)
        }
      }
      if (meetingTypesResult?.data) {
        setMeetingTypes(meetingTypesResult.data)
      }
      if (analyticsResult?.data) {
        setAnalyticsData(analyticsResult.data)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }, [viewMode, dateRange])

  // Memoized computations to prevent unnecessary re-renders
  // const selectedUserData = useMemo(() => {
  //   return selectedUser && analyticsData?.meetings 
  //     ? analyticsData.meetings.filter(m => m.userId === selectedUser)
  //     : analyticsData?.meetings || []
  // }, [selectedUser, analyticsData])

  // const selectedUserName = useMemo(() => {
  //   return selectedUser && analyticsData?.users
  //     ? analyticsData.users.find(u => u.userId === selectedUser)?.name || selectedUser
  //     : "All Users"
  // }, [selectedUser, analyticsData])

  // Load meeting types on mount
  React.useEffect(() => {
    loadMeetingTypes()
  }, [loadMeetingTypes])

  // Load initial data if not provided (when called from server-side without initial data)
  React.useEffect(() => {
    if (!initialContacts && !initialStats && !loading) {
      handleRefresh()
    }
  }, [initialContacts, initialStats]) // Remove handleRefresh and loading from dependencies

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <h3 className="font-semibold text-red-800">Error Loading CRM Data</h3>
        <p className="mt-2 text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with View Toggles */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Tabs value={viewMode} onValueChange={(value) => handleViewModeChange(value as ViewMode)}>
            <TabsList className="grid w-full grid-cols-3">
              {/* <TabsTrigger value="crm" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                CRM Data
              </TabsTrigger> */}
              {/* <TabsTrigger
                value="analytics"
                className="flex items-center gap-2"
              >
                <BarChart3 className="h-4 w-4" />
                Team Analytics
              </TabsTrigger>
              <TabsTrigger value="personal" className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Personal Analytics
              </TabsTrigger> */}
              <TabsTrigger value="individual" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Individual Profile
              </TabsTrigger>
              <TabsTrigger value="assignments" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Assignments
              </TabsTrigger>
              <TabsTrigger value="unified" className="flex items-center gap-2">
                <Link2 className="h-4 w-4" />
                Contact Linking
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="flex items-center space-x-4">
          <Button onClick={handleRefresh} disabled={loading} variant="outline" size="sm">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Individual Person View */}
      {viewMode === "individual" && <IndividualPersonPage />}

      {/* Meeting Assignments View */}
      {viewMode === "assignments" && (
        <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
          <LazyMeetingAssignmentsPanel />
        </React.Suspense>
      )}

      {/* Unified Contact View */}
      {viewMode === "unified" && (
        <div className="space-y-6">
          {/* Enhanced Contact Filter for Unified Search */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Contact Linking & Unified View
              </CardTitle>
              <CardDescription>
                Search across all contact systems and link contacts to see their complete journey
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ContactFilter
                onContactSelect={(contact) => {
                  if (contact) {
                    // Convert CRMContact to UnifiedSearchResult
                    setUnifiedContact({
                      id: contact.id,
                      type: "crm",
                      email: contact.email,
                      name:
                        `${contact.firstName || ""} ${contact.lastName || ""}`.trim() ||
                        contact.email,
                      additionalInfo: contact.company?.name || contact.lifecycleStage || undefined,
                    })
                  } else {
                    setUnifiedContact(null)
                  }
                }}
                selectedContact={filteredContact}
              />
            </CardContent>
          </Card>

          {/* Unified Contact View Component */}
          <UnifiedContactView
            selectedContact={unifiedContact}
            adminUserId={user.id}
            onContactChange={setUnifiedContact}
          />

          {/* Link History Panel */}
          <LinkHistoryPanel
            adminUserId={user.id}
            onUnlinkSuccess={() => {
              // Refresh the unified contact view if a contact is selected
              if (unifiedContact) {
                // This will trigger a reload in the UnifiedContactView component
                setUnifiedContact({ ...unifiedContact })
              }
            }}
          />
        </div>
      )}

      {/* Contact Detail Modal */}
      <ContactDetailModal
        contact={selectedContact}
        open={contactModalOpen}
        onOpenChange={setContactModalOpen}
      />
    </div>
  )
}
