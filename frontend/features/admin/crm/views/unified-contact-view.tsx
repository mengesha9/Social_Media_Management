"use client"

import { useState, useEffect } from "react"
import { Users, Link2, Calendar, Mail, Phone, Building, User, MessageSquare, ExternalLink, Trash2, Plus } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { searchAllContactTypes, type UnifiedSearchResult } from "@/fetches/crm/getCRMContacts"
import { getLinkedContactGroup, unlinkContacts, type UnifiedContactGroup } from "@/fetches/crm/contactLinking"
import ContactLinkingModal from "../components/modals/contact-linking-modal"

interface UnifiedContactViewProps {
  selectedContact: UnifiedSearchResult | null
  adminUserId: string
  onContactChange?: (contact: UnifiedSearchResult | null) => void
}

export default function UnifiedContactView({ 
  selectedContact, 
  adminUserId, 
  onContactChange 
}: UnifiedContactViewProps) {
  const [unifiedGroup, setUnifiedGroup] = useState<UnifiedContactGroup | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linkModalOpen, setLinkModalOpen] = useState(false)
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null)

  // Load unified contact group when contact changes
  useEffect(() => {
    if (selectedContact) {
      loadUnifiedGroup()
    } else {
      setUnifiedGroup(null)
      setError(null)
    }
  }, [selectedContact])

  const loadUnifiedGroup = async () => {
    if (!selectedContact) return

    setLoading(true)
    setError(null)

    try {
      const response = await getLinkedContactGroup(selectedContact.type, selectedContact.id)
      
      if (response.error) {
        setError(response.error)
        setUnifiedGroup(null)
      } else {
        setUnifiedGroup(response.data)
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to load linked contacts")
      setUnifiedGroup(null)
    } finally {
      setLoading(false)
    }
  }

  const handleUnlink = async (linkId: string) => {
    setUnlinkingId(linkId)
    
    try {
      const response = await unlinkContacts(linkId, adminUserId)
      
      if (response.success) {
        // Reload the unified group to reflect changes
        await loadUnifiedGroup()
      } else {
        setError(response.error || "Failed to unlink contacts")
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to unlink contacts")
    } finally {
      setUnlinkingId(null)
    }
  }

  const handleLinkCreated = () => {
    // Reload the unified group when new links are created
    loadUnifiedGroup()
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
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

  const getTotalContactsCount = () => {
    if (!unifiedGroup) return 0
    return (
      unifiedGroup.linkedContacts.crmContacts.length +
      unifiedGroup.linkedContacts.platformUsers.length +
      unifiedGroup.linkedContacts.inboundContacts.length
    )
  }

  if (!selectedContact) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-gray-500">
            <Users className="mx-auto mb-4 h-12 w-12 opacity-50" />
            <p>Select a contact to view their unified profile and linked contacts</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center">
            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
            <p>Loading unified contact view...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert className="border-red-200 bg-red-50">
            <AlertDescription className="text-red-800">{error}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Unified Contact View
              </CardTitle>
              <CardDescription>
                Complete view of {selectedContact.name} across all systems
              </CardDescription>
            </div>
            <Button onClick={() => setLinkModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Link More Contacts
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Primary Contact Display */}
          <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-lg">
              {selectedContact.name[0].toUpperCase()}
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">{selectedContact.name}</h3>
              <p className="text-muted-foreground">{selectedContact.email}</p>
              {selectedContact.additionalInfo && (
                <p className="text-sm text-muted-foreground">{selectedContact.additionalInfo}</p>
              )}
            </div>
            <Badge className={getContactTypeColor(selectedContact.type)}>
              {getContactTypeLabel(selectedContact.type)}
            </Badge>
          </div>

          {/* Summary Stats */}
          {unifiedGroup && (
            <div className="grid grid-cols-4 gap-4 mt-4">
              <div className="text-center">
                <div className="text-2xl font-bold">{getTotalContactsCount()}</div>
                <div className="text-sm text-muted-foreground">Total Contacts</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{unifiedGroup.linkHistory.length}</div>
                <div className="text-sm text-muted-foreground">Link History</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{unifiedGroup.totalActivities}</div>
                <div className="text-sm text-muted-foreground">Activities</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {unifiedGroup.linkedContacts.crmContacts.length + 
                   unifiedGroup.linkedContacts.platformUsers.length + 
                   unifiedGroup.linkedContacts.inboundContacts.length > 1 ? "Yes" : "No"}
                </div>
                <div className="text-sm text-muted-foreground">Has Links</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {unifiedGroup && (
        <>
          {/* CRM Contacts */}
          {unifiedGroup.linkedContacts.crmContacts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-4 w-4" />
                  CRM Contacts ({unifiedGroup.linkedContacts.crmContacts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {unifiedGroup.linkedContacts.crmContacts.map((contact) => (
                  <div key={contact.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                        {(contact.firstName?.[0] || contact.email[0]).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">
                          {`${contact.firstName || ""} ${contact.lastName || ""}`.trim() || "No Name"}
                        </p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {contact.email}
                        </p>
                        {contact.jobTitle && (
                          <p className="text-xs text-muted-foreground">{contact.jobTitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {contact.lifecycleStage && (
                        <Badge variant="outline">{contact.lifecycleStage}</Badge>
                      )}
                      <Badge className="bg-blue-100 text-blue-800">CRM</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Platform Users */}
          {unifiedGroup.linkedContacts.platformUsers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Platform Users ({unifiedGroup.linkedContacts.platformUsers.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {unifiedGroup.linkedContacts.platformUsers.map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white font-medium">
                        {user.fullName[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{user.fullName}</p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {user.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Member since {formatDate(user.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{user.plan}</Badge>
                      <Badge className="bg-green-100 text-green-800">Platform User</Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Inbound Contacts */}
          {unifiedGroup.linkedContacts.inboundContacts.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Inbound Contacts ({unifiedGroup.linkedContacts.inboundContacts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {unifiedGroup.linkedContacts.inboundContacts.map((contact) => (
                  <div key={contact.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-500 rounded-full flex items-center justify-center text-white font-medium">
                        {(contact.name?.[0] || contact.email[0]).toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{contact.name || "No Name"}</p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {contact.email}
                        </p>
                        {contact.message && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            "{contact.message}"
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Submitted {formatDate(contact.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-purple-100 text-purple-800">Inbound</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Link History */}
          {unifiedGroup.linkHistory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Link History ({unifiedGroup.linkHistory.length})
                </CardTitle>
                <CardDescription>
                  Audit trail of all contact linking activities
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {unifiedGroup.linkHistory.map((link) => (
                  <div key={link.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <p className="text-sm">
                        <span className="font-medium">
                          {getContactTypeLabel(link.primaryContactType)}
                        </span>
                        {" linked to "}
                        <span className="font-medium">
                          {getContactTypeLabel(link.linkedContactType)}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        by {link.createdByUser?.fullName || "Unknown"} on {formatDate(link.createdAt)}
                      </p>
                      {link.notes && (
                        <p className="text-xs text-muted-foreground mt-1 italic">
                          "{link.notes}"
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUnlink(link.id)}
                      disabled={unlinkingId === link.id}
                    >
                      {unlinkingId === link.id ? (
                        <div className="animate-spin h-3 w-3 border border-current border-t-transparent rounded-full" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Contact Linking Modal */}
      <ContactLinkingModal
        open={linkModalOpen}
        onOpenChange={setLinkModalOpen}
        primaryContact={selectedContact}
        adminUserId={adminUserId}
        onLinkCreated={handleLinkCreated}
      />
    </div>
  )
}