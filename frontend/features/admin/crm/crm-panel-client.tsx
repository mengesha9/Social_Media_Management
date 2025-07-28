"use client"
import React, { useState, useCallback, useMemo } from "react"
import { getCRMDashboardDataClient } from "@/fetches/crm/getCRMDashboardData";
import { getFirefliesAnalyticsClient, type FirefliesAnalyticsData } from "@/fetches/admin/getFirefliesAnalyticsClient";
import { getMeetingTypes, type MeetingType } from "@/fetches/crm/getMeetingTypes";
import type { CRMContact, CRMStats } from "@/types/crm";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RefreshCw, BarChart3, Users, Calendar, TrendingUp, User, Link2 } from "lucide-react"
import UserFlowAnalysis from "./components/charts/analytics/lead-source-lifecycle-sankey"
import {
  TeamSentimentChart,
  FillerWordsTrendChart,
  QuestionsPerMeetingChart,
  MeetingsDurationTrendsChart,
  SpeakingTimeDistributionChart,
  PersonFilter,
  PersonalPerformanceTrend,
  PersonalVsTeamComparison,
  PersonalMeetingInsights
} from "./components"
import ContactDetailModal from "./components/modals/contact-detail-modal"
import ContactFilter from "./components/filters/contact-filter"
import ContactInformationPanel from "./components/panels/contact-information-panel"
import { ContactLifecycleJourneyComponent } from "@/components/custom/contact-lifecycle-journey"
import { IndividualPersonPage } from "./views/individual-profile/index"
import UnifiedContactView from "./views/unified-contact-view"
import LinkHistoryPanel from "./components/audit/link-history-panel"
import { type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"

// Lazy load these components to improve initial load
const LazyLifecycleProgressionChart = React.lazy(() => 
  import("./components/charts/analytics/lifecycle-progression-chart").then(m => ({ 
    default: m.default 
  }))
)
const LazyBookingStats = React.lazy(() => 
  import("./components/widgets/booking-stats").then(m => ({ 
    default: m.default 
  }))
)
const LazyUpcomingBookings = React.lazy(() => 
  import("./components/widgets/upcoming-bookings").then(m => ({ 
    default: m.default 
  }))
)
const LazyMeetingAssignmentsPanel = React.lazy(() => 
  import("./meeting-assignments/meeting-assignments-panel").then(m => ({ 
    default: m.MeetingAssignmentsPanel 
  }))
)

interface CRMPanelClientProps {
  initialContacts: CRMContact[] | null
  initialStats: CRMStats | null
  initialAnalyticsData: FirefliesAnalyticsData | null
  analyticsError: string | null
  error: string | null
}

type ViewMode = "crm" | "analytics" | "personal" | "individual" | "assignments" | "unified"

// Component skeleton for lazy loaded components
function ComponentSkeleton({ height = "h-64" }: { height?: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="h-6 bg-muted rounded animate-pulse w-48" />
      </CardHeader>
      <CardContent>
        <div className={`${height} bg-muted rounded animate-pulse`} />
      </CardContent>
    </Card>
  )
}

export default function CRMPanelClient({ 
  initialContacts, 
  initialStats, 
  initialAnalyticsData,
  analyticsError,
  error 
}: CRMPanelClientProps) {
  const [contacts, setContacts] = useState<CRMContact[] | null>(initialContacts)
  const [stats, setStats] = useState<CRMStats | null>(initialStats)
  const [analyticsData, setAnalyticsData] = useState<FirefliesAnalyticsData | null>(initialAnalyticsData)
  const [loading, setLoading] = useState(false)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("crm")
  const [selectedUser, setSelectedUser] = useState<string>("")
  const [selectedContact, setSelectedContact] = useState<CRMContact | null>(null)
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([])
  const [selectedMeetingType, setSelectedMeetingType] = useState<string>("all")
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [filteredContact, setFilteredContact] = useState<CRMContact | null>(null)
  const [unifiedContact, setUnifiedContact] = useState<UnifiedSearchResult | null>(null)
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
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
      console.error("Error loading analytics data:", error)
    } finally {
      setAnalyticsLoading(false)
    }
  }, [analyticsData, analyticsLoading, dateRange])

  // Handle view mode changes with lazy loading
  const handleViewModeChange = useCallback(async (newMode: ViewMode) => {
    setViewMode(newMode)
    
    // Lazy load analytics data when needed
    if ((newMode === "analytics" || newMode === "personal") && !analyticsData) {
      await loadAnalyticsData()
    }
  }, [analyticsData, loadAnalyticsData])

  // Load meeting types
  const loadMeetingTypes = useCallback(async () => {
    try {
      const result = await getMeetingTypes()
      if (result.data) {
        setMeetingTypes(result.data)
      }
    } catch (error) {
      console.error("Error loading meeting types:", error)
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
      console.error("Error refreshing data:", error)
    } finally {
      setLoading(false)
    }
  }, [viewMode, dateRange])

  // Optimized date range change with debouncing
  const handleDateRangeChange = useCallback(async (start: string, end: string) => {
    setDateRange({ start, end })
    if (viewMode === "analytics" || viewMode === "personal") {
      setAnalyticsLoading(true)
      try {
        const result = await getFirefliesAnalyticsClient(start, end)
        if (result.data) {
          setAnalyticsData(result.data)
        }
      } catch (error) {
        console.error("Error updating date range:", error)
      } finally {
        setAnalyticsLoading(false)
      }
    }
  }, [viewMode])

  const handleContactClick = useCallback((contact: CRMContact) => {
    setSelectedContact(contact)
    setContactModalOpen(true)
  }, [])

  // Memoized computations to prevent unnecessary re-renders
  const selectedUserData = useMemo(() => {
    return selectedUser && analyticsData?.meetings 
      ? analyticsData.meetings.filter(m => m.userId === selectedUser)
      : analyticsData?.meetings || []
  }, [selectedUser, analyticsData])

  const selectedUserName = useMemo(() => {
    return selectedUser && analyticsData?.users
      ? analyticsData.users.find(u => u.userId === selectedUser)?.name || selectedUser
      : "All Users"
  }, [selectedUser, analyticsData])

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

  // Memoized Sankey data to prevent recalculation
  const sankeyStats = useMemo(() => stats, [stats])

  // Extract meeting type names for the filter
  const meetingTypeNames = useMemo(() => {
    return meetingTypes.map(mt => mt.type)
  }, [meetingTypes])

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-red-800 font-semibold">Error Loading CRM Data</h3>
        <p className="text-red-600 mt-2">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with View Toggles */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Tabs
            value={viewMode}
            onValueChange={(value) => handleViewModeChange(value as ViewMode)}
          >
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="crm" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                CRM Data
              </TabsTrigger>
              <TabsTrigger
                value="analytics"
                className="flex items-center gap-2"
              >
                <BarChart3 className="h-4 w-4" />
                Team Analytics
              </TabsTrigger>
              <TabsTrigger value="personal" className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Personal Analytics
              </TabsTrigger>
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
          <Button
            onClick={handleRefresh}
            disabled={loading}
            variant="outline"
            size="sm"
          >
            <RefreshCw
              className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Date Range Controls for Analytics Views */}
      {(viewMode === "analytics" || viewMode === "personal") && (
        <div className="flex items-center space-x-2">
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) =>
              handleDateRangeChange(e.target.value, dateRange.end)
            }
            className="rounded-md border border-gray-300 px-3 py-1 text-sm"
          />
          <span className="text-gray-500">to</span>
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) =>
              handleDateRangeChange(dateRange.start, e.target.value)
            }
            className="rounded-md border border-gray-300 px-3 py-1 text-sm"
          />
          {analyticsLoading && (
            <div className="text-muted-foreground flex items-center gap-2 text-sm">
              <RefreshCw className="h-4 w-4 animate-spin" />
              Loading analytics...
            </div>
          )}
        </div>
      )}

      {/* CRM View */}
      {viewMode === "crm" && (
        <div className="space-y-6">
          {/* Contact Filter */}
          <ContactFilter
            onContactSelect={setFilteredContact}
            selectedContact={filteredContact}
          />

          {/* Contact Information Panel */}
          {filteredContact && (
            <ContactInformationPanel contact={filteredContact} />
          )}

          {/* Contact Lifecycle Journey - Always Visible */}
          <ContactLifecycleJourneyComponent showSearch={true} />

          {/* Lazy loaded booking components with suspense */}
          <React.Suspense fallback={<ComponentSkeleton />}>
            <LazyBookingStats />
          </React.Suspense>

          {/* Stats Cards */}
          {stats && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Contacts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {stats.totalContacts}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Companies
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {stats.totalCompanies}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Lazy loaded upcoming bookings */}
          <React.Suspense fallback={<ComponentSkeleton />}>
            <LazyUpcomingBookings />
          </React.Suspense>

          {/* Last Sync Info */}
          {stats?.lastSyncInfo && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Last Sync</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Completed At</p>
                    <p className="font-medium">
                      {new Date(
                        stats.lastSyncInfo.completedAt
                      ).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Contacts Processed</p>
                    <p className="font-medium">
                      {stats.lastSyncInfo.contactsProcessed}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Companies Processed</p>
                    <p className="font-medium">
                      {stats.lastSyncInfo.companiesProcessed}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Lazy loaded lifecycle chart */}
          <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
            <LazyLifecycleProgressionChart />
          </React.Suspense>

          {/* Contacts Table */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Contacts</CardTitle>
              <CardDescription>
                Latest contacts from HubSpot ({contacts?.length || 0} total) -
                Click to view details
              </CardDescription>
            </CardHeader>
            <CardContent>
              {contacts && contacts.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Lifecycle Stage</TableHead>
                      <TableHead>Lead Source</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contacts.slice(0, 10).map((contact) => (
                      <TableRow
                        key={contact.id}
                        className="hover:bg-muted/50 cursor-pointer"
                        onClick={() => handleContactClick(contact)}
                      >
                        <TableCell>
                          {contact.firstName || contact.lastName
                            ? `${contact.firstName || ""} ${contact.lastName || ""}`.trim()
                            : "N/A"}
                        </TableCell>
                        <TableCell>{contact.email}</TableCell>
                        <TableCell>{contact.company?.name || "N/A"}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {contact.lifecycleStage || "Unknown"}
                          </Badge>
                        </TableCell>
                        <TableCell>{contact.leadSource || "N/A"}</TableCell>
                        <TableCell>
                          {contact.createdAt
                            ? new Date(contact.createdAt).toLocaleDateString()
                            : "N/A"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-8 text-center text-gray-500">
                  No contacts found. Try running a CRM sync.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Lifecycle Stages Breakdown */}
          {stats && Object.keys(stats.contactsByLifecycleStage).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Contacts by Lifecycle Stage</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {Object.entries(stats.contactsByLifecycleStage).map(
                    ([stage, count]) => (
                      <div key={stage} className="text-center">
                        <p className="text-2xl font-bold">{count}</p>
                        <p className="text-sm text-gray-600 capitalize">
                          {stage}
                        </p>
                      </div>
                    )
                  )}
                </div>
                <div className="mt-6 border-t pt-6">
                  <h4 className="mb-3 font-medium">Key Insights</h4>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="bg-card rounded-lg border p-4">
                      <div className="text-accent-foreground text-2xl font-bold">
                        {Object.values(stats.contactsByLifecycleStage).reduce(
                          (sum, count) => sum + count,
                          0
                        )}
                      </div>
                      <div className="text-accent-foreground text-sm">
                        Total Contacts in Funnel
                      </div>
                    </div>
                    <div className="bg-card rounded-lg border p-4">
                      <div className="text-accent-foreground text-2xl font-bold">
                        {Object.keys(stats.contactsByLifecycleStage).length}
                      </div>
                      <div className="text-accent-foreground text-sm">
                        Total Lifecycle Stages
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Memoized Sankey Chart */}
          {sankeyStats &&
            Object.keys(sankeyStats.contactsByLeadSource).some(
              (source) => sankeyStats.contactsByLeadSource[source] > 0
            ) &&
            Object.keys(sankeyStats.contactsByLifecycleStage).some(
              (stage) => sankeyStats.contactsByLifecycleStage[stage] > 0
            ) && (
              <UserFlowAnalysis
                stats={sankeyStats}
                meetingTypes={meetingTypeNames}
                selectedMeetingType={selectedMeetingType}
                onMeetingTypeChange={setSelectedMeetingType}
              />
            )}
        </div>
      )}

      {/* Team Analytics View */}
      {viewMode === "analytics" && (
        <div className="space-y-6">
          {analyticsError ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <p>Analytics data unavailable</p>
                  <p className="text-sm">{analyticsError}</p>
                </div>
              </CardContent>
            </Card>
          ) : analyticsLoading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <ComponentSkeleton key={i} />
              ))}
            </div>
          ) : analyticsData &&
            analyticsData.teamAnalytics &&
            analyticsData.users ? (
            <>
              {/* Analytics Summary */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Users
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analyticsData.summary.totalUsers}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Meetings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analyticsData.summary.totalMeetings}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Avg Daily Meetings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {analyticsData.teamAnalytics &&
                      analyticsData.teamAnalytics.length > 0
                        ? Math.round(
                            analyticsData.teamAnalytics.reduce(
                              (sum, day) => sum + (day.totalMeetingsCount || 0),
                              0
                            ) / analyticsData.teamAnalytics.length
                          )
                        : 0}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Date Range
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm">
                      {new Date(dateRange.start).toLocaleDateString()} -{" "}
                      {new Date(dateRange.end).toLocaleDateString()}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Team Charts */}
              {analyticsData.teamAnalytics &&
                analyticsData.teamAnalytics.length > 0 && (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <TeamSentimentChart data={analyticsData.teamAnalytics} />
                    <QuestionsPerMeetingChart
                      data={analyticsData.teamAnalytics}
                    />
                    <FillerWordsTrendChart data={analyticsData.teamAnalytics} />
                    <MeetingsDurationTrendsChart
                      teamData={analyticsData.teamAnalytics}
                      meetingsData={analyticsData.meetings || []}
                    />
                  </div>
                )}

              {/* User-level Charts */}
              {analyticsData.userConversations && analyticsData.users && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-1">
                  <SpeakingTimeDistributionChart
                    conversationsData={analyticsData.userConversations}
                    usersData={analyticsData.users}
                  />
                </div>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <Calendar className="mx-auto mb-4 h-12 w-12 opacity-50" />
                  <p>No analytics data available</p>
                  <p className="text-sm">
                    Try adjusting the date range or check if data has been
                    synced
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Personal Analytics View */}
      {viewMode === "personal" && (
        <div className="space-y-6">
          {analyticsError ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <p>Personal analytics unavailable</p>
                  <p className="text-sm">{analyticsError}</p>
                </div>
              </CardContent>
            </Card>
          ) : analyticsLoading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {[...Array(2)].map((_, i) => (
                <ComponentSkeleton key={i} />
              ))}
            </div>
          ) : analyticsData &&
            analyticsData.users &&
            analyticsData.users.length > 0 ? (
            <>
              {/* User Filter */}
              <PersonFilter
                users={analyticsData.users}
                selectedUserId={selectedUser || null}
                onUserSelect={(userId) => setSelectedUser(userId || "")}
              />

              {/* Personal Analytics Components */}
              {selectedUser &&
                analyticsData.userConversations &&
                analyticsData.teamAnalytics && (
                  <>
                    <PersonalMeetingInsights
                      meetings={selectedUserData}
                      userName={selectedUserName}
                    />

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <PersonalPerformanceTrend
                        data={analyticsData.userConversations.filter(
                          (c) => c.userId === selectedUser
                        )}
                        userName={selectedUserName}
                      />

                      <PersonalVsTeamComparison
                        userConversations={analyticsData.userConversations.filter(
                          (c) => c.userId === selectedUser
                        )}
                        teamAnalytics={analyticsData.teamAnalytics}
                        userName={selectedUserName}
                      />
                    </div>
                  </>
                )}

              {!selectedUser && (
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center text-gray-500">
                      <Users className="mx-auto mb-4 h-12 w-12 opacity-50" />
                      <p>Select a user to view personal analytics</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <Users className="mx-auto mb-4 h-12 w-12 opacity-50" />
                  <p>No user data available for personal analytics</p>
                  <p className="text-sm">
                    Check if Fireflies data has been synced
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Individual Person View */}
      {viewMode === "individual" && (
        <IndividualPersonPage />
      )}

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
                      name: `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email,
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
            adminUserId="temp-admin-id" // TODO: Get from auth context
            onContactChange={setUnifiedContact}
          />

          {/* Link History Panel */}
          <LinkHistoryPanel
            adminUserId="temp-admin-id" // TODO: Get from auth context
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
