"use client"

import { StageProgressionGraph } from "@/components/custom/stage-progression-graph"
import { StageTimelineChart } from "@/components/custom/stage-timeline-chart"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { getUserAgentsByEmailClient } from "@/fetches/admin/getUserAgentsByEmailClient"
import { getLinkedContactGroup } from "@/fetches/crm/contactLinking"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"
import { fetchContactLifecycleHistory } from "@/fetches/crm/getContactLifecycleHistoryClient"
import { CRMContact } from "@/types/crm"
import {
  Bot,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Search,
  Star,
  TrendingUp,
  Users,
} from "lucide-react"
import { useEffect, useState } from "react"

type UserAgentData = {
  id: string
  email: string
  fullName: string
  stripeCustomerId: string
  trialStartedAt: string
  trialEndsAt: string
  createdAt: string
  plan: string
  agents: Array<{
    id: string
    name: string
    client: string
    status: string
    isDraft: boolean
    createdAt: string
    hasFeedbackData?: boolean
    character?: {
      id: string
      name: string
    } | null
  }>
}

interface IndividualPersonPageProps {
  selectedContactFromTable?: {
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
  } | null
}

export function IndividualPersonPage({ selectedContactFromTable }: IndividualPersonPageProps) {
  const [selectedContact, setSelectedContact] = useState<CRMContact | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<any[]>([]) // Changed to any[] to support unified search results
  const [lifecycleJourney, setLifecycleJourney] = useState<ContactLifecycleJourney | null>(null)
  const [userAgentData, setUserAgentData] = useState<{
    data: UserAgentData | null
    accountExists: boolean
    loading: boolean
  }>({ data: null, accountExists: false, loading: false })
  const [linkedContacts, setLinkedContacts] = useState<any>(null) // Add state for linked contacts
  const [loading, setLoading] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showStageDetails, setShowStageDetails] = useState(false)

  // Handle contact selection from table
  useEffect(() => {
    if (selectedContactFromTable) {
      const crmContact: CRMContact = {
        id: selectedContactFromTable.id,
        hubspotId: selectedContactFromTable.hubspotId,
        email: selectedContactFromTable.email,
        firstName: selectedContactFromTable.firstName,
        lastName: selectedContactFromTable.lastName,
        phone: selectedContactFromTable.phone,
        jobTitle: selectedContactFromTable.jobTitle,
        lifecycleStage: selectedContactFromTable.lifecycleStage,
        leadSource: selectedContactFromTable.leadSource,
        hubspotScore: selectedContactFromTable.hubspotScore,
        website: selectedContactFromTable.website,
        linkedinUrl: selectedContactFromTable.linkedinUrl,
        twitterUrl: selectedContactFromTable.twitterUrl,
        city: selectedContactFromTable.city,
        state: selectedContactFromTable.state,
        country: selectedContactFromTable.country,
        createdAt: selectedContactFromTable.createdAt,
        updatedAt: selectedContactFromTable.updatedAt,
      }

      handleContactSelect(crmContact)
    }
  }, [selectedContactFromTable])

  // Debounced search for contacts
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (searchQuery.trim() && !selectedContact) {
        handleSearch()
      } else if (!searchQuery.trim()) {
        setSearchResults([])
        setShowDropdown(false)
      }
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [searchQuery, selectedContact])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setShowDropdown(false)
    }

    if (showDropdown) {
      document.addEventListener("click", handleClickOutside)
      return () => document.removeEventListener("click", handleClickOutside)
    }
  }, [showDropdown])

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setSearchLoading(true)
    try {
      // Call the API route directly since this is a client component
      const searchParams = new URLSearchParams({
        q: searchQuery, // Use 'q' for unified search that includes linked contacts
        limit: "30",
      })

      const response = await fetch(`/api/admin/crm/contacts?${searchParams.toString()}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch contacts")
      }

      setSearchResults(result.data || [])
      setShowDropdown(true)
    } catch (error) {
      console.error("Error searching contacts:", error)
    } finally {
      setSearchLoading(false)
    }
  }

  const handleContactSelect = async (contact: any) => {
    // Changed to any to support unified search results
    // Handle both CRM contacts and unified search results
    const contactData = contact.type
      ? {
          id: contact.id,
          email: contact.email,
          firstName: contact.name?.split(" ")[0] || "",
          lastName: contact.name?.split(" ").slice(1).join(" ") || "",
          lifecycleStage: contact.additionalInfo || contact.lifecycleStage,
        }
      : contact

    setSelectedContact(contactData)
    setSearchQuery(
      contact.name ||
        `${contact.firstName || ""} ${contact.lastName || ""}`.trim() ||
        contact.email,
    )
    setSearchResults([])
    setShowDropdown(false)
    setLoading(true)
    setUserAgentData({ data: null, accountExists: false, loading: true })
    setLinkedContacts(null)

    try {
      // Fetch lifecycle journey, user agent data, and linked contacts in parallel
      const promises = [
        contact.type !== "user" && contact.type !== "inbound"
          ? fetchContactLifecycleHistory(contactData.id)
          : Promise.resolve(null),
        getUserAgentsByEmailClient(contactData.email),
        contact.type
          ? getLinkedContactGroup(contact.type, contact.id)
          : getLinkedContactGroup("crm", contactData.id),
      ]

      const [journey, userAgents, linkedContactsResult] = await Promise.all(promises)

      setLifecycleJourney(journey)
      setUserAgentData({
        data: userAgents.data,
        accountExists: userAgents.accountExists,
        loading: false,
      })

      console.log(userAgentData.data)

      if (linkedContactsResult && !linkedContactsResult.error) {
        setLinkedContacts(linkedContactsResult.data)
      }
    } catch (error) {
      console.error("Error loading contact data:", error)
      setUserAgentData({ data: null, accountExists: false, loading: false })
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleDateString()
  }

  return (
    <div className="space-y-6">
      {/* Clean Search Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Individual Profile</h1>
        </div>

        {/* Linear-style Search */}
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform" />
          <Input
            placeholder="Search contacts by name or email..."
            value={searchQuery}
            onChange={(e) => {
              const newValue = e.target.value
              setSearchQuery(newValue)

              // If user is typing and we have a selected contact,
              // check if they're typing something different than the selected contact's name
              if (selectedContact) {
                const currentContactName =
                  `${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() ||
                  selectedContact.email
                if (newValue !== currentContactName) {
                  // User is searching for someone new, clear the selection
                  setSelectedContact(null)
                  setLifecycleJourney(null)
                }
              }
            }}
            className="bg-background border-border focus:border-foreground/20 pl-10 transition-colors"
          />

          {/* Dropdown Results */}
          {showDropdown && searchResults.length > 0 && (
            <div
              className="bg-background border-border absolute top-full right-0 left-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-md border shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-1">
                {searchResults.map((contact) => (
                  <div
                    key={contact.type ? `${contact.type}-${contact.id}` : contact.id}
                    className="hover:bg-muted/50 flex cursor-pointer items-center gap-3 rounded p-2 transition-colors"
                    onClick={() => handleContactSelect(contact)}
                  >
                    <div className="bg-muted flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium">
                      {(
                        contact.name?.[0] ||
                        contact.firstName?.[0] ||
                        contact.email[0]
                      ).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {contact.name ||
                          `${contact.firstName || ""} ${contact.lastName || ""}`.trim() ||
                          contact.email}
                      </p>
                      <p className="text-muted-foreground truncate text-sm">{contact.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {contact.type && (
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            contact.type === "crm"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                              : contact.type === "user"
                                ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200"
                                : contact.type === "inbound"
                                  ? "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200"
                                  : ""
                          }`}
                        >
                          {contact.type === "crm"
                            ? "CRM"
                            : contact.type === "user"
                              ? "User"
                              : contact.type === "inbound"
                                ? "Inbound"
                                : contact.type}
                        </Badge>
                      )}
                      {(contact.lifecycleStage || contact.additionalInfo) && (
                        <Badge variant="secondary" className="text-xs">
                          {contact.additionalInfo || contact.lifecycleStage}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {showDropdown && searchResults.length === 0 && !searchLoading && searchQuery.trim() && (
            <div
              className="bg-background border-border absolute top-full right-0 left-0 z-50 mt-1 rounded-md border p-4 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-muted-foreground text-center text-sm">No contacts found</p>
            </div>
          )}

          {/* Loading */}
          {searchLoading && (
            <div
              className="bg-background border-border absolute top-full right-0 left-0 z-50 mt-1 rounded-md border p-4 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-muted-foreground text-center text-sm">Searching...</p>
            </div>
          )}
        </div>
      </div>

      {/* Selected Contact Display */}
      {selectedContact && (
        <div className="space-y-6">
          {/* Contact Header - Redesigned */}
          <div className="bg-background border-border rounded-lg border p-6">
            <div className="flex items-start gap-6">
              {/* Avatar and Name */}
              <div className="flex items-center gap-4">
                <div className="bg-muted flex h-20 w-20 items-center justify-center rounded-full text-2xl font-semibold">
                  {(selectedContact.firstName?.[0] || selectedContact.email[0]).toUpperCase()}
                </div>
                <div>
                  <h2 className="mb-1 text-2xl font-semibold">
                    {`${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() ||
                      "No Name"}
                  </h2>
                  <div className="flex items-center gap-3">
                    {selectedContact.hubspotScore && (
                      <div className="text-muted-foreground flex items-center gap-1 text-sm">
                        <Star className="h-4 w-4" />
                        {selectedContact.hubspotScore}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Contact Information Grid */}
              <div className="flex-1">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="text-muted-foreground h-4 w-4" />
                      <span>{selectedContact.email}</span>
                    </div>
                    {selectedContact.phone && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="text-muted-foreground h-4 w-4" />
                        <span>{selectedContact.phone}</span>
                      </div>
                    )}
                    {selectedContact.jobTitle && (
                      <div className="flex items-center gap-2 text-sm">
                        <Building2 className="text-muted-foreground h-4 w-4" />
                        <span>{selectedContact.jobTitle}</span>
                        {selectedContact.company && (
                          <span className="text-muted-foreground">
                            at {selectedContact.company.name}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {(selectedContact.city || selectedContact.state || selectedContact.country) && (
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="text-muted-foreground h-4 w-4" />
                        <span>
                          {[selectedContact.city, selectedContact.state, selectedContact.country]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </div>
                    )}
                    {selectedContact.leadSource && (
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="text-muted-foreground h-4 w-4" />
                        <span>Source: {selectedContact.leadSource}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="text-muted-foreground h-4 w-4" />
                      <span>
                        Created:{" "}
                        {formatDate(
                          userAgentData.accountExists && userAgentData.data
                            ? userAgentData.data.createdAt
                            : selectedContact.createdAt,
                        )}
                      </span>
                    </div>
                    {selectedContact.dealAmount && (
                      <div className="text-sm font-medium text-green-600">
                        ${selectedContact.dealAmount.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {/* Squib Account Information */}
                {userAgentData.accountExists && userAgentData.data && (
                  <div className="border-border mt-4 border-t pt-4">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-sm font-medium">Account details</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="space-y-2">
                        <div>
                          <span className="text-muted-foreground">Customer ID: </span>
                          <span className="font-medium">
                            {userAgentData.data.stripeCustomerId || "N/A"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Plan: </span>
                          <Badge variant="secondary">{userAgentData.data.plan}</Badge>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Agents created: </span>
                          <span className="font-medium">{userAgentData.data.agents.length}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Links */}
            {(selectedContact.website || selectedContact.linkedinUrl) && (
              <div className="border-border mt-6 flex gap-4 border-t pt-4">
                {selectedContact.website && (
                  <a
                    href={selectedContact.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm"
                  >
                    Website
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {selectedContact.linkedinUrl && (
                  <a
                    href={selectedContact.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm"
                  >
                    LinkedIn
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Linked Contacts Section */}
          {linkedContacts &&
            (linkedContacts.linkedContacts.crmContacts.length > 1 ||
              linkedContacts.linkedContacts.platformUsers.length > 0 ||
              linkedContacts.linkedContacts.inboundContacts.length > 0) && (
              <div className="bg-background border-border overflow-hidden rounded-lg border">
                <div className="border-border border-b p-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    <h3 className="font-semibold">Linked Contacts</h3>
                    <Badge variant="secondary" className="ml-2">
                      {linkedContacts.linkedContacts.crmContacts.length +
                        linkedContacts.linkedContacts.platformUsers.length +
                        linkedContacts.linkedContacts.inboundContacts.length}{" "}
                      total
                    </Badge>
                  </div>
                </div>
                <div className="space-y-4 p-6">
                  {/* CRM Contacts */}
                  {linkedContacts.linkedContacts.crmContacts.length > 0 && (
                    <div>
                      <h4 className="text-muted-foreground mb-2 text-sm font-medium">
                        CRM Contacts
                      </h4>
                      <div className="space-y-2">
                        {linkedContacts.linkedContacts.crmContacts.map((contact: any) => (
                          <div
                            key={contact.id}
                            className="bg-muted/30 flex items-center justify-between rounded-lg p-3"
                          >
                            <div>
                              <p className="font-medium">
                                {contact.firstName} {contact.lastName}
                              </p>
                              <p className="text-muted-foreground text-sm">{contact.email}</p>
                              {contact.lifecycleStage && (
                                <Badge variant="outline" className="mt-1">
                                  {contact.lifecycleStage}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Platform Users */}
                  {linkedContacts.linkedContacts.platformUsers.length > 0 && (
                    <div>
                      <h4 className="text-muted-foreground mb-2 text-sm font-medium">
                        Platform Users
                      </h4>
                      <div className="space-y-2">
                        {linkedContacts.linkedContacts.platformUsers.map((user: any) => (
                          <div
                            key={user.id}
                            className="flex items-center justify-between rounded-lg bg-green-50 p-3 dark:bg-green-950/30"
                          >
                            <div>
                              <p className="font-medium">{user.fullName}</p>
                              <p className="text-muted-foreground text-sm">{user.email}</p>
                              <Badge
                                variant="outline"
                                className="mt-1 bg-green-100 dark:bg-green-900/50"
                              >
                                {user.plan} plan
                              </Badge>
                              {user.plan === "trial" && (
                                <>
                                  <p className="text-muted-foreground mt-1 text-sm">
                                    Trial started: {formatDate(user.trialStartedAt)}
                                  </p>
                                  <p className="text-muted-foreground text-sm">
                                    Trial ends: {formatDate(user.trialEndsAt)}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Inbound Contacts */}
                  {linkedContacts.linkedContacts.inboundContacts.length > 0 && (
                    <div>
                      <h4 className="text-muted-foreground mb-2 text-sm font-medium">
                        Inbound Inquiries
                      </h4>
                      <div className="space-y-2">
                        {linkedContacts.linkedContacts.inboundContacts.map((contact: any) => (
                          <div
                            key={contact.id}
                            className="flex items-center justify-between rounded-lg bg-purple-50 p-3 dark:bg-purple-950/30"
                          >
                            <div>
                              <p className="font-medium">{contact.name || contact.email}</p>
                              <p className="text-muted-foreground text-sm">{contact.email}</p>
                              {contact.message && (
                                <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                                  {contact.message}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* Agent Information */}
          <div className="bg-background border-border overflow-hidden rounded-lg border">
            <div className="border-border border-b p-4">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">Agents</h3>
              </div>
            </div>
            <div className="p-6">
              {userAgentData.loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="border-muted border-t-foreground mr-3 h-6 w-6 animate-spin rounded-full border-2" />
                  <span className="text-muted-foreground">Checking account status...</span>
                </div>
              ) : !userAgentData.accountExists ? (
                <div className="py-8 text-center">
                  <Users className="text-muted-foreground mx-auto mb-4 h-12 w-12 opacity-50" />
                  <p className="mb-2 text-lg font-medium">No Account Found</p>
                  <p className="text-muted-foreground text-sm">
                    This contact has not created a Squib account with this email address.
                  </p>
                </div>
              ) : userAgentData.data ? (
                <div className="space-y-4">
                  {/* Agents */}
                  {userAgentData.data.agents.length === 0 ? (
                    <div className="border-border rounded-lg border border-dashed py-6 text-center">
                      <Bot className="text-muted-foreground mx-auto mb-2 h-8 w-8 opacity-50" />
                      <p className="font-medium">No Agents Created</p>
                      <p className="text-muted-foreground text-sm">
                        This user has an account but hasn't created any agents yet.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <h4 className="mb-3 font-medium">
                        Agents ({userAgentData.data.agents.length})
                      </h4>
                      <div className="space-y-3">
                        {userAgentData.data.agents.map((agent) => (
                          <div key={agent.id} className="border-border rounded-lg border p-4">
                            <div className="mb-2 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {agent.client === "twitter" ? (
                                  <TwitterIcon className="h-6 w-6" />
                                ) : (
                                  <LinkedinIcon className="h-8 w-8" />
                                )}
                                <span className="font-medium">{agent.name}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${
                                    agent.isDraft
                                      ? "bg-gray-100 text-gray-800 dark:bg-gray-950 dark:text-gray-200"
                                      : agent.status === "stopped"
                                        ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                                        : agent.status === "running"
                                          ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200"
                                          : "bg-gray-100 text-gray-800 dark:bg-gray-950 dark:text-gray-200"
                                  }`}
                                >
                                  {agent.isDraft ? "Draft" : agent.status}
                                </Badge>
                              </div>
                            </div>
                            {agent.character && agent.isDraft ? (
                              <div className="text-muted-foreground text-sm">
                                User has filled out the initial agent form and is currently on the
                                post approval/rejection step. They have not completed their agent
                                yet.
                              </div>
                            ) : agent.character ? (
                              <div className="text-muted-foreground text-sm">
                                Character: {agent.character.name}
                              </div>
                            ) : agent.hasFeedbackData ? (
                              <div className="text-muted-foreground text-sm">
                                User has filled out the initial agent form and is currently on the
                                post approval/rejection step. They have not completed their agent
                                yet.
                              </div>
                            ) : (
                              <div className="text-muted-foreground text-sm">
                                For this agent, the user has not created a character. They are on
                                the initial form step.
                              </div>
                            )}
                            <div className="text-muted-foreground mt-1 text-right text-xs">
                              Created: {new Date(agent.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-muted-foreground">Failed to load account information</p>
                </div>
              )}
            </div>
          </div>

          {/* Contact Meetings */}
          {/* <div className="bg-background border-border overflow-hidden rounded-lg border">
            <div className="border-border border-b p-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                <h3 className="font-semibold">Meetings</h3>
              </div>
            </div>
            <div className="p-6">
              <ContactMeetings 
                contactId={selectedContact.id} 
                contactName={`${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() || selectedContact.email}
              />
            </div>
          </div> */}

          {/* Stage Progression */}
          {loading ? (
            <div className="bg-background border-border rounded-lg border p-12">
              <div className="flex items-center justify-center">
                <div className="border-muted border-t-foreground mr-3 h-6 w-6 animate-spin rounded-full border-2" />
                <span className="text-muted-foreground">Loading stage progression...</span>
              </div>
            </div>
          ) : lifecycleJourney ? (
            <div className="space-y-6">
              {/* Timeline Chart */}
              <div className="bg-background border-border overflow-hidden rounded-lg border">
                <div className="border-border border-b p-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    <h3 className="font-semibold">Stage Duration Timeline</h3>
                  </div>
                </div>
                <div className="p-6">
                  <StageTimelineChart journey={lifecycleJourney} />
                </div>

                {/* Expandable Stage Details Tab */}
                <div className="border-border border-t">
                  <button
                    onClick={() => setShowStageDetails(!showStageDetails)}
                    className="hover:bg-muted/50 flex w-full cursor-pointer items-center justify-between p-4 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      <span className="font-medium">Stage Details</span>
                    </div>
                    {showStageDetails ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {showStageDetails && (
                    <div className="border-border border-t">
                      <StageProgressionGraph journey={lifecycleJourney} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-background border-border rounded-lg border p-6">
              <div className="text-muted-foreground text-center">
                <TrendingUp className="mx-auto mb-2 h-8 w-8 opacity-50" />
                <p>No stage progression data available</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!selectedContact && (
        <div className="bg-background border-border rounded-lg border p-12">
          <div className="text-muted-foreground text-center">
            <Search className="mx-auto mb-4 h-12 w-12 opacity-50" />
            <p className="mb-2 text-lg font-medium">Search for a contact</p>
            <p className="text-sm">
              Type a name or email address above to find and view detailed contact information
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
