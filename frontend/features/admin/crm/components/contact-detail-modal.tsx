"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Building2, Mail, Phone, Globe, MapPin, Calendar } from "lucide-react"
import { CRMContact } from "@/types/crm"
import { ContactBookings } from "./contact-bookings"

interface ContactDetailModalProps {
  contact: CRMContact | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ContactDetailModal({ contact, open, onOpenChange }: ContactDetailModalProps) {
  if (!contact) return null

  const fullName = `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || "No Name"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{fullName}</DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <Badge variant="secondary">{contact.lifecycleStage || "Unknown"}</Badge>
            {contact.leadSource && (
              <span className="text-sm text-muted-foreground">
                Source: {contact.leadSource}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="overview" className="mt-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            {/* Contact Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{contact.email}</span>
                </div>

                {contact.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span>{contact.phone}</span>
                  </div>
                )}

                {contact.jobTitle && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>{contact.jobTitle}</span>
                  </div>
                )}

                {contact.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <a
                      href={contact.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-500 hover:underline"
                    >
                      {contact.website}
                    </a>
                  </div>
                )}

                {(contact.city || contact.state || contact.country) && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {[contact.city, contact.state, contact.country]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Company Information */}
            {contact.company && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Company Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="font-medium">{contact.company.name}</p>
                    {contact.company.industry && (
                      <p className="text-sm text-muted-foreground">
                        {contact.company.industry}
                      </p>
                    )}
                  </div>

                  {contact.company.website && (
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={contact.company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-500 hover:underline"
                      >
                        {contact.company.website}
                      </a>
                    </div>
                  )}

                  {contact.company.employeeCount && (
                    <div>
                      <span className="text-sm text-muted-foreground">
                        Employees: {contact.company.employeeCount}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Metadata */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Created</p>
                    <p>{contact.createdAt ? new Date(contact.createdAt).toLocaleString() : "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Updated</p>
                    <p>{contact.updatedAt ? new Date(contact.updatedAt).toLocaleString() : "N/A"}</p>
                  </div>
                  {contact.hubspotId && (
                    <div>
                      <p className="text-muted-foreground">HubSpot ID</p>
                      <p>{contact.hubspotId}</p>
                    </div>
                  )}
                  {contact.hubspotScore && (
                    <div>
                      <p className="text-muted-foreground">Score</p>
                      <p>{contact.hubspotScore}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bookings">
            <ContactBookings contactId={contact.id} />
          </TabsContent>

          <TabsContent value="activity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Activity Timeline</CardTitle>
                <CardDescription>
                  Recent activities and interactions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  Activity timeline coming soon
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
} 