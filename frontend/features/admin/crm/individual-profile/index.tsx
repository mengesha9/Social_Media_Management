"use client"

import React, { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Search, X, Mail, Phone, Building2, MapPin, Calendar, TrendingUp, Star, ExternalLink, ChevronDown, ChevronUp } from "lucide-react"
import { StageProgressionGraph } from "@/components/custom/stage-progression-graph"
import { StageTimelineChart } from "@/components/custom/stage-timeline-chart"
import { CRMContact } from "@/types/crm"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"
import { fetchContactLifecycleHistory } from "@/fetches/crm/getContactLifecycleHistoryClient"
import { getCRMContactsClient } from "@/fetches/crm/getCRMContactsClient"

export function IndividualPersonPage() {
  const [selectedContact, setSelectedContact] = useState<CRMContact | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<CRMContact[]>([])
  const [lifecycleJourney, setLifecycleJourney] = useState<ContactLifecycleJourney | null>(null)
  const [loading, setLoading] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showStageDetails, setShowStageDetails] = useState(false)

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
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [showDropdown])

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setSearchLoading(true)
    try {
      const result = await getCRMContactsClient(
        { search: searchQuery },
        { limit: 10 }
      )
      setSearchResults(result.data || [])
      setShowDropdown(true)
    } catch (error) {
      console.error("Error searching contacts:", error)
    } finally {
      setSearchLoading(false)
    }
  }

  const handleContactSelect = async (contact: CRMContact) => {
    setSelectedContact(contact)
    setSearchQuery(`${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email)
    setSearchResults([])
    setShowDropdown(false)
    setLoading(true)
    
    try {
      const journey = await fetchContactLifecycleHistory(contact.id)
      setLifecycleJourney(journey)
    } catch (error) {
      console.error("Error loading lifecycle journey:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleClearSelection = () => {
    setSelectedContact(null)
    setLifecycleJourney(null)
    setSearchQuery("")
    setSearchResults([])
    setShowDropdown(false)
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleDateString()
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Clean Search Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Individual Profile</h1>
        </div>

        {/* Linear-style Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts by name or email..."
            value={searchQuery}
            onChange={(e) => {
              const newValue = e.target.value
              setSearchQuery(newValue)
              
              // If user is typing and we have a selected contact, 
              // check if they're typing something different than the selected contact's name
              if (selectedContact) {
                const currentContactName = `${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() || selectedContact.email
                if (newValue !== currentContactName) {
                  // User is searching for someone new, clear the selection
                  setSelectedContact(null)
                  setLifecycleJourney(null)
                }
              }
            }}
            className="pl-10 bg-background border-border focus:border-foreground/20 transition-colors"
          />

          {/* Dropdown Results */}
          {showDropdown && searchResults.length > 0 && (
            <div 
              className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border border-border rounded-md shadow-lg max-h-80 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-1">
                {searchResults.map((contact) => (
                  <div
                    key={contact.id}
                    className="flex items-center gap-3 p-2 hover:bg-muted/50 rounded cursor-pointer transition-colors"
                    onClick={() => handleContactSelect(contact)}
                  >
                    <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center text-sm font-medium">
                      {(contact.firstName?.[0] || contact.email[0]).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        {`${contact.firstName || ""} ${contact.lastName || ""}`.trim() || contact.email}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">{contact.email}</p>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {contact.lifecycleStage || "Unknown"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {showDropdown && searchResults.length === 0 && !searchLoading && searchQuery.trim() && (
            <div 
              className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border border-border rounded-md shadow-lg p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-muted-foreground text-center">
                No contacts found
              </p>
            </div>
          )}

          {/* Loading */}
          {searchLoading && (
            <div 
              className="absolute top-full left-0 right-0 z-50 mt-1 bg-background border border-border rounded-md shadow-lg p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="text-sm text-muted-foreground text-center">
                Searching...
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Selected Contact Display */}
      {selectedContact && (
        <div className="space-y-6">
          {/* Contact Header - Redesigned */}
          <div className="bg-background border border-border rounded-lg p-6">
            <div className="flex items-start gap-6">
              {/* Avatar and Name */}
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center text-2xl font-semibold">
                  {(selectedContact.firstName?.[0] || selectedContact.email[0]).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-2xl font-semibold mb-1">
                    {`${selectedContact.firstName || ""} ${selectedContact.lastName || ""}`.trim() || "No Name"}
                  </h2>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary">
                      {selectedContact.lifecycleStage || "Unknown"}
                    </Badge>
                    {selectedContact.hubspotScore && (
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Star className="h-4 w-4" />
                        {selectedContact.hubspotScore}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Contact Information Grid */}
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedContact.email}</span>
                  </div>
                  {selectedContact.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedContact.phone}</span>
                    </div>
                  )}
                  {selectedContact.jobTitle && (
                    <div className="flex items-center gap-2 text-sm">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedContact.jobTitle}</span>
                      {selectedContact.company && (
                        <span className="text-muted-foreground">at {selectedContact.company.name}</span>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="space-y-2">
                  {(selectedContact.city || selectedContact.state || selectedContact.country) && (
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {[selectedContact.city, selectedContact.state, selectedContact.country]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </div>
                  )}
                  {selectedContact.leadSource && (
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>Source: {selectedContact.leadSource}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>Created: {formatDate(selectedContact.createdAt)}</span>
                  </div>
                  {selectedContact.dealAmount && (
                    <div className="text-sm text-green-600 font-medium">
                      ${selectedContact.dealAmount.toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Links */}
            {(selectedContact.website || selectedContact.linkedinUrl) && (
              <div className="flex gap-4 mt-6 pt-4 border-t border-border">
                {selectedContact.website && (
                  <a
                    href={selectedContact.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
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
                    className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
                  >
                    LinkedIn
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Stage Progression */}
          {loading ? (
            <div className="bg-background border border-border rounded-lg p-12">
              <div className="flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-muted border-t-foreground rounded-full animate-spin mr-3" />
                <span className="text-muted-foreground">Loading stage progression...</span>
              </div>
            </div>
          ) : lifecycleJourney ? (
            <div className="space-y-6">
              {/* Timeline Chart */}
              <div className="bg-background border border-border rounded-lg overflow-hidden">
                <div className="p-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    <h3 className="font-semibold">Stage Duration Timeline</h3>
                  </div>
                </div>
                <div className="p-6">
                  <StageTimelineChart journey={lifecycleJourney} />
                </div>
                
                {/* Expandable Stage Details Tab */}
                <div className="border-t border-border">
                  <button
                    onClick={() => setShowStageDetails(!showStageDetails)}
                    className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors cursor-pointer"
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
                    <div className="border-t border-border">
                      <StageProgressionGraph journey={lifecycleJourney} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-background border border-border rounded-lg p-6">
              <div className="text-center text-muted-foreground">
                <TrendingUp className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No stage progression data available</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!selectedContact && (
        <div className="bg-background border border-border rounded-lg p-12">
          <div className="text-center text-muted-foreground">
            <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">Search for a contact</p>
            <p className="text-sm">
              Type a name or email address above to find and view detailed contact information
            </p>
          </div>
        </div>
      )}
    </div>
  )
}