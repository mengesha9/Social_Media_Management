"use client"

import { Badge } from "@/components/ui/badge"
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
import { getCRMContactsClient } from "@/fetches/crm/getCRMContactsClient"
import { CRMContact } from "@/types/crm"
import { Search, User, X } from "lucide-react"
import { useEffect, useState } from "react"

interface ContactFilterProps {
  onContactSelect: (contact: CRMContact | null) => void
  selectedContact: CRMContact | null
}

export default function ContactFilter({ onContactSelect, selectedContact }: ContactFilterProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [lifecycleFilter, setLifecycleFilter] = useState<string>("all")
  const [leadSourceFilter, setLeadSourceFilter] = useState<string>("all")
  const [contacts, setContacts] = useState<CRMContact[]>([])
  const [loading, setLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)

  const fetchContacts = async () => {
    if (!searchTerm && lifecycleFilter === "all" && leadSourceFilter === "all") {
      setContacts([])
      return
    }

    setLoading(true)
    try {
      const filters = {
        search: searchTerm || undefined,
        lifecycleStage: lifecycleFilter !== "all" ? lifecycleFilter : undefined,
        leadSource: leadSourceFilter !== "all" ? leadSourceFilter : undefined,
      }

      const result = await getCRMContactsClient(filters, { limit: 20 })
      if (result.data) {
        setContacts(result.data)
        setShowDropdown(true)
      }
    } catch (error) {
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      fetchContacts()
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [searchTerm, lifecycleFilter, leadSourceFilter])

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

  const handleContactSelect = (contact: CRMContact) => {
    onContactSelect(contact)
    setShowDropdown(false)
    setSearchTerm(`${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email)
  }

  const clearSelection = () => {
    onContactSelect(null)
    setSearchTerm("")
    setLifecycleFilter("all")
    setLeadSourceFilter("all")
    setContacts([])
    setShowDropdown(false)
  }

  const lifecycleStages = [
    { value: "all", label: "All Stages" },
    { value: "lead", label: "Lead" },
    { value: "demo", label: "Demo" },
    { value: "customer", label: "Customer" },
    { value: "future", label: "Future" },
    { value: "networking", label: "Networking" },
    { value: "internal", label: "Internal" },
    { value: "hiring", label: "Hiring" },
    { value: "quickchat", label: "Quick Chat" },
    { value: "discover", label: "Discovery" },
    { value: "catchall", label: "Catch All" },
    { value: "other", label: "Other" },
  ]

  const leadSources = [
    { value: "all", label: "All Sources" },
    { value: "cal_booking", label: "Cal.com Booking" },
    { value: "manual", label: "Manual Entry" },
    { value: "import", label: "Import" },
  ]

  return (
    <Card className="relative">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          Contact Filter
        </CardTitle>
        <CardDescription>Search and filter contacts to view detailed information</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Selected Contact Display */}
        {selectedContact && (
          <div className="bg-muted flex items-center justify-between rounded-lg p-3">
            <div className="flex items-center gap-3">
              <div className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium">
                {(selectedContact.firstName?.[0] || selectedContact.email[0]).toUpperCase()}
              </div>
              <div>
                <p className="font-medium">
                  {`${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() ||
                    "No Name"}
                </p>
                <p className="text-muted-foreground text-sm">{selectedContact.email}</p>
              </div>
              <Badge variant="secondary">{selectedContact.lifecycleStage || "Unknown"}</Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Search and Filters */}
        {!selectedContact && (
          <>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform" />
                <Input
                  placeholder="Search by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={lifecycleFilter} onValueChange={setLifecycleFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Lifecycle Stage" />
                </SelectTrigger>
                <SelectContent>
                  {lifecycleStages.map((stage) => (
                    <SelectItem key={stage.value} value={stage.value}>
                      {stage.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={leadSourceFilter} onValueChange={setLeadSourceFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Lead Source" />
                </SelectTrigger>
                <SelectContent>
                  {leadSources.map((source) => (
                    <SelectItem key={source.value} value={source.value}>
                      {source.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Search Results Dropdown */}
            {showDropdown && contacts.length > 0 && (
              <div
                className="bg-background absolute top-full right-0 left-0 z-50 mt-1 max-h-80 overflow-y-auto rounded-lg border shadow-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-2">
                  <p className="text-muted-foreground mb-2 text-sm">
                    {contacts.length} contact{contacts.length !== 1 ? "s" : ""} found
                  </p>
                  <div className="space-y-1">
                    {contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="hover:bg-muted flex cursor-pointer items-center gap-3 rounded p-2"
                        onClick={() => handleContactSelect(contact)}
                      >
                        <div className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium">
                          {(contact.firstName?.[0] || contact.email[0]).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">
                            {`${contact.firstName || ""} ${contact.lastName || ""}`.trim() ||
                              "No Name"}
                          </p>
                          <p className="text-muted-foreground text-sm">{contact.email}</p>
                          {contact.company?.name && (
                            <p className="text-muted-foreground text-xs">{contact.company.name}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <Badge variant="secondary" className="text-xs">
                            {contact.lifecycleStage || "Unknown"}
                          </Badge>
                          {contact.leadSource && (
                            <p className="text-muted-foreground mt-1 text-xs">
                              {contact.leadSource}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* No Results Message */}
            {showDropdown &&
              contacts.length === 0 &&
              !loading &&
              (searchTerm || lifecycleFilter !== "all" || leadSourceFilter !== "all") && (
                <div
                  className="bg-background absolute top-full right-0 left-0 z-50 mt-1 rounded-lg border p-4 shadow-lg"
                  onClick={(e) => e.stopPropagation()}
                >
                  <p className="text-muted-foreground text-center text-sm">
                    No contacts found matching your criteria
                  </p>
                </div>
              )}

            {/* Loading State */}
            {loading && (
              <div
                className="bg-background absolute top-full right-0 left-0 z-50 mt-1 rounded-lg border p-4 shadow-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-muted-foreground text-center text-sm">Searching contacts...</p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
