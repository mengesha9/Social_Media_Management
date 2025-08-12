"use client"

import React, { useState, useCallback } from "react"
import type { CRMContact } from "@/types/crm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RefreshCw, Calendar, User, Link2 } from "lucide-react"
import ContactFilter from "./components/filters/contact-filter"
import { IndividualPersonPage } from "./views/individual-profile/index"
import UnifiedContactView from "./views/unified-contact-view"
import LinkHistoryPanel from "./components/audit/link-history-panel"
import { type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"
import { UserInfo } from "@/types/user"

const LazyMeetingAssignmentsPanel = React.lazy(() =>
  import("./meeting-assignments/meeting-assignments-panel").then((m) => ({
    default: m.MeetingAssignmentsPanel,
  })),
)

interface CRMPanelClientProps {
  user: UserInfo
}

type ViewMode = "individual" | "assignments" | "unified"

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

export default function CRMPanelClient({ user }: CRMPanelClientProps) {
  const [loading, setLoading] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("individual")
  const [filteredContact, setFilteredContact] = useState<CRMContact | null>(null)
  const [unifiedContact, setUnifiedContact] = useState<UnifiedSearchResult | null>(null)

  const handleRefresh = useCallback(async () => {
    setLoading(true)
    try {
      // Add any necessary refresh logic here
      await new Promise((resolve) => setTimeout(resolve, 500))
    } catch (error) {
      console.error("Refresh error:", error)
    } finally {
      setLoading(false)
    }
  }, [])


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as ViewMode)}>
          <TabsList className="grid w-full grid-cols-3">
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

        <Button onClick={handleRefresh} disabled={loading} variant="outline" size="sm">
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {viewMode === "individual" && <IndividualPersonPage />}

      {viewMode === "assignments" && (
        <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
          <LazyMeetingAssignmentsPanel />
        </React.Suspense>
      )}

      {viewMode === "unified" && (
        <div className="space-y-6">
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

          <UnifiedContactView
            selectedContact={unifiedContact}
            adminUserId={user.id}
            onContactChange={setUnifiedContact}
          />

          <LinkHistoryPanel
            adminUserId={user.id}
            onUnlinkSuccess={() => {
              if (unifiedContact) {
                setUnifiedContact({ ...unifiedContact })
              }
            }}
          />
        </div>
      )}

    </div>
  )
}
