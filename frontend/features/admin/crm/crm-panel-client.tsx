"use client"

import React, { useState, useCallback } from "react"
import type { CRMContact } from "@/types/crm"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Calendar, User, Link2, Users, LayoutDashboard, Linkedin } from "lucide-react"
import ContactFilter from "./components/filters/contact-filter"
import { IndividualPersonPage } from "./views/individual-profile/index"
import UnifiedContactView from "./views/unified-contact-view"
import LinkHistoryPanel from "./components/audit/link-history-panel"
import { type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"
import { UserInfo } from "@/types/user"
import LinkedInAdminPage from "./views/linkedin/linkedin-admin-page"

const LazyMeetingAssignmentsPanel = React.lazy(() =>
  import("./meeting-assignments/meeting-assignments-panel").then((m) => ({
    default: m.MeetingAssignmentsPanel,
  })),
)

const LazyContactsTable = React.lazy(() =>
  import("./contacts/contacts-table").then((m) => ({
    default: m.ContactsTable,
  })),
)

const LazyCustomerDashboard = React.lazy(() =>
  import("./dashboards/customer-dashboard").then((m) => ({
    default: m.CustomerDashboard,
  })),
)

interface CRMPanelClientProps {
  user: UserInfo
}

interface Contact {
  id: string
  hubspotId: string | null
  email: string
  firstName: string | null
  lastName: string | null
  fullName: string
  phone: string | null
  jobTitle: string | null
  lifecycleStage: string | null
  leadSource: string | null
  hubspotScore: number | null
  website: string | null
  linkedinUrl: string | null
  twitterUrl: string | null
  city: string | null
  state: string | null
  country: string | null
  createdAt: string
  updatedAt: string
  hasUserAccount: boolean
  user: {
    id: string
    fullName: string | null
    createdAt: string
    plan: string | null
  } | null
}

type ViewMode = "individual" | "assignments" | "unified" | "contacts" | "dashboards" | "linkedin"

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
  const [viewMode, setViewMode] = useState<ViewMode>("dashboards")
  const [filteredContact, setFilteredContact] = useState<CRMContact | null>(null)
  const [unifiedContact, setUnifiedContact] = useState<UnifiedSearchResult | null>(null)
  const [selectedContactFromTable, setSelectedContactFromTable] = useState<Contact | null>(null)

  const handleContactSelectFromTable = useCallback((contact: Contact) => {
    setSelectedContactFromTable(contact)
    setViewMode("individual")
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={viewMode}
            onValueChange={(value) => setViewMode(value as ViewMode)}
            className="w-fit overflow-x-auto"
          >
            <TabsList className="flex flex-wrap justify-start gap-1">
              <TabsTrigger value="dashboards" className="flex items-center gap-1 px-2 py-1 sm:px-4">
                <LayoutDashboard className="h-4 w-4" />
                <span className="xs:inline hidden sm:inline">Dashboards</span>
              </TabsTrigger>
              <TabsTrigger value="individual" className="flex items-center gap-1 px-2 py-1 sm:px-4">
                <User className="h-4 w-4" />
                <span className="xs:inline hidden sm:inline">Individual</span>
              </TabsTrigger>
              <TabsTrigger value="contacts" className="flex items-center gap-1 px-2 py-1 sm:px-4">
                <Users className="h-4 w-4" />
                <span className="xs:inline hidden sm:inline">Contacts</span>
              </TabsTrigger>
              <TabsTrigger
                value="assignments"
                className="flex items-center gap-1 px-2 py-1 sm:px-4"
              >
                <Calendar className="h-4 w-4" />
                <span className="xs:inline hidden sm:inline">Assignments</span>
              </TabsTrigger>
              <TabsTrigger value="unified" className="flex items-center gap-1 px-2 py-1 sm:px-4">
                <Link2 className="h-4 w-4" />
                <span className="xs:inline hidden sm:inline">Linking</span>
              </TabsTrigger>
              <TabsTrigger value="linkedin" className="flex items-center gap-1 px-2 py-1 sm:px-4">
                <span className="xs:inline hidden sm:inline">LinkedIn</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {viewMode === "individual" && (
        <IndividualPersonPage selectedContactFromTable={selectedContactFromTable} />
      )}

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

          <UnifiedContactView selectedContact={unifiedContact} adminUserId={user.id} />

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

      {viewMode === "contacts" && (
        <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
          <LazyContactsTable onContactSelect={handleContactSelectFromTable} />
        </React.Suspense>
      )}

      {viewMode === "dashboards" && (
        <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
          <LazyCustomerDashboard />
        </React.Suspense>
      )}

      {viewMode === "linkedin" && (
        <React.Suspense fallback={<ComponentSkeleton height="h-96" />}>
          <LinkedInAdminPage />
        </React.Suspense>
      )}
    </div>
  )
}
