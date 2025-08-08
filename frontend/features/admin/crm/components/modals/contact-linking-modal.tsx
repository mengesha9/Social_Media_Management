"use client"

import { useState, useEffect } from "react"
import { Search, Users, Link2, X, Plus, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { searchAllContactTypes, type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"
import { linkContacts, type ContactLinkRequest } from "@/fetches/crm/contactLinking"

interface ContactLinkingModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  primaryContact?: UnifiedSearchResult | null
  adminUserId: string
  onLinkCreated?: () => void
}

export default function ContactLinkingModal({
  open,
  onOpenChange,
  primaryContact: initialPrimaryContact,
  adminUserId,
  onLinkCreated
}: ContactLinkingModalProps) {
  const [primaryContact, setPrimaryContact] = useState<UnifiedSearchResult | null>(initialPrimaryContact || null)
  const [searchTerm, setSearchTerm] = useState("")
  const [searchResults, setSearchResults] = useState<UnifiedSearchResult[]>([])
  const [selectedContacts, setSelectedContacts] = useState<UnifiedSearchResult[]>([])
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Reset state when modal opens/closes
  useEffect(() => {
    if (open) {
      setPrimaryContact(initialPrimaryContact || null)
      setSelectedContacts([])
      setNotes("")
      setError(null)
      setSuccess(null)
      setSearchTerm("")
      setSearchResults([])
    }
  }, [open, initialPrimaryContact])

  // Search for contacts
  const handleSearch = async () => {
    if (!searchTerm || searchTerm.trim().length < 2) {
      setSearchResults([])
      return
    }

    setSearching(true)
    setError(null)

    try {
      const response = await searchAllContactTypes(searchTerm, 20)
      
      if (response.error) {
        setError(response.error)
        setSearchResults([])
      } else {
        // Filter out already selected contacts and primary contact
        const filtered = (response.data || []).filter(contact => {
          const isPrimary = primaryContact && contact.id === primaryContact.id && contact.type === primaryContact.type
          const isSelected = selectedContacts.some(selected => 
            selected.id === contact.id && selected.type === contact.type
          )
          return !isPrimary && !isSelected
        })
        
        setSearchResults(filtered)
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Search failed")
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }

  // Debounced search
  useEffect(() => {
    const debounceTimer = setTimeout(handleSearch, 300)
    return () => clearTimeout(debounceTimer)
  }, [searchTerm])

  const selectPrimaryContact = (contact: UnifiedSearchResult) => {
    setPrimaryContact(contact)
    setSearchTerm("")
    setSearchResults([])
  }

  const addContactToLink = (contact: UnifiedSearchResult) => {
    setSelectedContacts(prev => [...prev, contact])
    setSearchResults(prev => prev.filter(c => !(c.id === contact.id && c.type === contact.type)))
  }

  const removeContactFromLink = (contact: UnifiedSearchResult) => {
    setSelectedContacts(prev => prev.filter(c => !(c.id === contact.id && c.type === contact.type)))
  }

  const handleCreateLinks = async () => {
    if (!primaryContact || selectedContacts.length === 0) {
      setError("Please select a primary contact and at least one contact to link")
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const request: ContactLinkRequest = {
        primaryContact: {
          type: primaryContact.type,
          id: primaryContact.id,
        },
        contactsToLink: selectedContacts.map(contact => ({
          type: contact.type,
          id: contact.id,
        })),
        adminUserId,
        notes: notes.trim() || undefined,
      }

      const response = await linkContacts(request)

      if (response.success) {
        // Check if any links were actually created
        const linksCreated = response.data?.linksCreated || 0
        const errors = response.data?.errors || []
        
        if (linksCreated > 0) {
          setSuccess(`Successfully created ${linksCreated} link(s)`)
          
          // Show any partial errors
          if (errors.length > 0) {
            setError(`Some links failed: ${errors.join(', ')}`)
          }
          
          setSelectedContacts([])
          setNotes("")
          onLinkCreated?.()
          
          // Auto-close modal after success
          setTimeout(() => {
            onOpenChange(false)
          }, 2000)
        } else if (errors.length > 0) {
          // No links created, show errors
          setError(`Failed to create links: ${errors.join(', ')}`)
        } else {
          setError("No links were created. The contacts may already be linked.")
        }
      } else {
        // Show detailed error message
        const errorMessage = response.data?.errors && response.data.errors.length > 0 
          ? response.data.errors.join(', ')
          : response.message || response.error || "Failed to create links"
        setError(errorMessage)
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to create links")
    } finally {
      setLoading(false)
    }
  }

  const getContactDisplayName = (contact: UnifiedSearchResult) => {
    return contact.name || contact.email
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Link Contacts
          </DialogTitle>
          <DialogDescription>
            Link contacts from different systems to see their complete journey. All links are manual and tracked for audit purposes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Error/Success Messages */}
          {error && (
            <Alert className="border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">{error}</AlertDescription>
            </Alert>
          )}
          
          {success && (
            <Alert className="border-green-200 bg-green-50">
              <AlertDescription className="text-green-800">{success}</AlertDescription>
            </Alert>
          )}

          {/* Primary Contact Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">1. Select Primary Contact</CardTitle>
              <CardDescription>
                Choose the main contact that others will be linked to
              </CardDescription>
            </CardHeader>
            <CardContent>
              {primaryContact ? (
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-medium">
                      {getContactDisplayName(primaryContact)[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium">{getContactDisplayName(primaryContact)}</p>
                      <p className="text-sm text-muted-foreground">{primaryContact.email}</p>
                      {primaryContact.additionalInfo && (
                        <p className="text-xs text-muted-foreground">{primaryContact.additionalInfo}</p>
                      )}
                    </div>
                    <Badge className={getContactTypeColor(primaryContact.type)}>
                      {getContactTypeLabel(primaryContact.type)}
                    </Badge>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setPrimaryContact(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="mx-auto h-12 w-12 opacity-50 mb-3" />
                  <p>Search and select a primary contact below</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact Search */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {primaryContact ? "2. Search Contacts to Link" : "Search Contacts"}
              </CardTitle>
              <CardDescription>
                Search across CRM, Platform Users, and Inbound Contacts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Search Results */}
              {searching && (
                <div className="text-center py-4 text-muted-foreground">
                  <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2" />
                  Searching...
                </div>
              )}

              {!searching && searchResults.length > 0 && (
                <div className="space-y-2 max-h-60 overflow-y-auto border rounded-lg p-2">
                  {searchResults.map((contact) => (
                    <div
                      key={`${contact.type}-${contact.id}`}
                      className="flex items-center justify-between p-2 hover:bg-muted rounded cursor-pointer"
                      onClick={() => primaryContact ? addContactToLink(contact) : selectPrimaryContact(contact)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                          {getContactDisplayName(contact)[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{getContactDisplayName(contact)}</p>
                          <p className="text-xs text-muted-foreground">{contact.email}</p>
                          {contact.additionalInfo && (
                            <p className="text-xs text-muted-foreground">{contact.additionalInfo}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={getContactTypeColor(contact.type)} variant="outline">
                          {getContactTypeLabel(contact.type)}
                        </Badge>
                        <Button size="sm" variant="outline">
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!searching && searchTerm && searchResults.length === 0 && (
                <div className="text-center py-4 text-muted-foreground">
                  No contacts found matching "{searchTerm}"
                </div>
              )}
            </CardContent>
          </Card>

          {/* Selected Contacts to Link */}
          {primaryContact && selectedContacts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">3. Contacts to Link</CardTitle>
                <CardDescription>
                  These contacts will be linked to the primary contact
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {selectedContacts.map((contact) => (
                    <div
                      key={`${contact.type}-${contact.id}`}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                          {getContactDisplayName(contact)[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{getContactDisplayName(contact)}</p>
                          <p className="text-xs text-muted-foreground">{contact.email}</p>
                          {contact.additionalInfo && (
                            <p className="text-xs text-muted-foreground">{contact.additionalInfo}</p>
                          )}
                        </div>
                        <Badge className={getContactTypeColor(contact.type)}>
                          {getContactTypeLabel(contact.type)}
                        </Badge>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => removeContactFromLink(contact)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Notes */}
          {primaryContact && selectedContacts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">4. Add Notes (Optional)</CardTitle>
                <CardDescription>
                  Explain why these contacts are being linked for audit purposes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="e.g., Same person using different email addresses - confirmed via phone call"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleCreateLinks}
            disabled={!primaryContact || selectedContacts.length === 0 || loading}
            className="min-w-[120px]"
          >
            {loading ? (
              <>
                <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                Linking...
              </>
            ) : (
              `Link ${selectedContacts.length} Contact${selectedContacts.length !== 1 ? 's' : ''}`
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}