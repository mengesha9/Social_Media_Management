"use client"

import { useState, useEffect } from "react"
import { Search, User, Filter, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CRMContact } from "@/types/crm"
import { getCRMContactsClient } from "@/fetches/crm/getCRMContactsClient"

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
      console.error("Error fetching contacts:", error)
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
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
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
    { value: "fireflies_meeting", label: "Fireflies Meeting" },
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
        <CardDescription>
          Search and filter contacts to view detailed information
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Selected Contact Display */}
        {selectedContact && (
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                {(selectedContact.firstName?.[0] || selectedContact.email[0]).toUpperCase()}
              </div>
              <div>
                <p className="font-medium">
                  {`${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() || "No Name"}
                </p>
                <p className="text-sm text-muted-foreground">{selectedContact.email}</p>
              </div>
              <Badge variant="secondary">
                {selectedContact.lifecycleStage || "Unknown"}
              </Badge>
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
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
                className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-lg max-h-80 overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-2">
                  <p className="text-sm text-muted-foreground mb-2">
                    {contacts.length} contact{contacts.length !== 1 ? 's' : ''} found
                  </p>
                  <div className="space-y-1">
                    {contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="flex items-center gap-3 p-2 hover:bg-muted rounded cursor-pointer"
                        onClick={() => handleContactSelect(contact)}
                      >
                        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                          {(contact.firstName?.[0] || contact.email[0]).toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">
                            {`${contact.firstName || ""} ${contact.lastName || ""}`.trim() || "No Name"}
                          </p>
                          <p className="text-sm text-muted-foreground">{contact.email}</p>
                          {contact.company?.name && (
                            <p className="text-xs text-muted-foreground">{contact.company.name}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <Badge variant="secondary" className="text-xs">
                            {contact.lifecycleStage || "Unknown"}
                          </Badge>
                          {contact.leadSource && (
                            <p className="text-xs text-muted-foreground mt-1">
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
            {showDropdown && contacts.length === 0 && !loading && (searchTerm || lifecycleFilter !== "all" || leadSourceFilter !== "all") && (
              <div 
                className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-lg p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-sm text-muted-foreground text-center">
                  No contacts found matching your criteria
                </p>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div 
                className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border rounded-lg shadow-lg p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-sm text-muted-foreground text-center">
                  Searching contacts...
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
} 