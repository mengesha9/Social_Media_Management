"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { 
  Building2, 
  Mail, 
  Phone, 
  Globe, 
  MapPin, 
  TrendingUp, 
  Activity,
  ExternalLink,
  User,
  Star,
  LinkIcon
} from "lucide-react"
import { CRMContact } from "@/types/crm"
import ContactBookings from "../widgets/contact-bookings"
import { ContactLifecycleJourneyComponent } from "@/components/custom/contact-lifecycle-journey"
import { useEffect, useState } from "react"
import { fetchContactLifecycleHistory } from "@/fetches/crm/getContactLifecycleHistoryClient"

interface ContactInformationPanelProps {
  contact: CRMContact | null
}

export default function ContactInformationPanel({ contact }: ContactInformationPanelProps) {
  const [currentStage, setCurrentStage] = useState<string | null>(null)

  useEffect(() => {
    const loadCurrentStage = async () => {
      if (!contact) return
      
      try {
        const journey = await fetchContactLifecycleHistory(contact.id)
        if (journey && journey.stageDurations && journey.stageDurations.length > 0) {
          // Sort stages by start date and get the last one (most recent)
          const sortedStages = [...journey.stageDurations].sort(
            (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
          )
          const currentStage = sortedStages[sortedStages.length - 1].stage
          setCurrentStage(currentStage)
        } else if (journey) {
          // Fallback to journey.currentStage if no stageDurations
          setCurrentStage(journey.currentStage || "Unknown")
        } else {
          // Fallback to contact's lifecycleStage if no journey data
          setCurrentStage(contact.lifecycleStage || "Unknown")
        }
      } catch (error) {
        console.error("Error loading lifecycle history:", error)
        // Fallback to contact's lifecycleStage on error
        setCurrentStage(contact.lifecycleStage || "Unknown")
      }
    }

    loadCurrentStage()
  }, [contact])
  if (!contact) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground py-12">
            <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">No Contact Selected</p>
            <p className="text-sm">Use the contact filter above to search and select a contact to view detailed information</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const fullName = `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || "No Name"
  const hasLocation = contact.city || contact.state || contact.country
  const locationString = [contact.city, contact.state, contact.country].filter(Boolean).join(", ")

  return (
    <div className="space-y-6">
      {/* Contact Header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-xl font-bold">
                {(contact.firstName?.[0] || contact.email[0]).toUpperCase()}
              </div>
              <div>
                <h2 className="text-2xl font-bold">{fullName}</h2>
                <p className="text-muted-foreground">{contact.email}</p>
                {contact.jobTitle && (
                  <p className="text-sm text-muted-foreground">{contact.jobTitle}</p>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge variant="secondary" className="text-sm">
                {currentStage || "Loading..."}
              </Badge>
              {contact.leadSource && (
                <Badge variant="outline" className="text-xs">
                  Source: {contact.leadSource}
                </Badge>
              )}
              {contact.hubspotScore && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-4 w-4" />
                  Score: {contact.hubspotScore}
                </div>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Detailed Information Tabs */}
      <Card>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="company">Company</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="journey">Journey</TabsTrigger>
            <TabsTrigger value="hubspot">HubSpot</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Contact Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Contact Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">Email:</span>
                      <span>{contact.email}</span>
                    </div>

                    {contact.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">Phone:</span>
                        <span>{contact.phone}</span>
                      </div>
                    )}

                    {contact.jobTitle && (
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">Job Title:</span>
                        <span>{contact.jobTitle}</span>
                      </div>
                    )}

                    {hasLocation && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">Location:</span>
                        <span>{locationString}</span>
                      </div>
                    )}

                    {contact.website && (
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">Website:</span>
                        <a
                          href={contact.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline flex items-center gap-1"
                        >
                          {contact.website}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}

                    {contact.linkedinUrl && (
                      <div className="flex items-center gap-2">
                        <LinkIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">LinkedIn:</span>
                        <a
                          href={contact.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline flex items-center gap-1"
                        >
                          View Profile
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}

                    {contact.twitterUrl && (
                      <div className="flex items-center gap-2">
                        <LinkIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">Twitter:</span>
                        <a
                          href={contact.twitterUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline flex items-center gap-1"
                        >
                          View Profile
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Key Metrics */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Key Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {contact.hubspotScore && (
                      <div className="text-center p-3 bg-muted rounded-lg">
                        <div className="text-2xl font-bold text-primary">{contact.hubspotScore}</div>
                        <div className="text-sm text-muted-foreground">HubSpot Score</div>
                      </div>
                    )}

                    {contact.dealAmount && (
                      <div className="text-center p-3 bg-muted rounded-lg">
                        <div className="text-2xl font-bold text-green-600">
                          ${contact.dealAmount.toLocaleString()}
                        </div>
                        <div className="text-sm text-muted-foreground">Deal Amount</div>
                      </div>
                    )}

                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">
                        {currentStage || "Loading..."}
                      </div>
                      <div className="text-sm text-muted-foreground">Lifecycle Stage</div>
                    </div>

                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-2xl font-bold">
                        {contact.leadSource || "Unknown"}
                      </div>
                      <div className="text-sm text-muted-foreground">Lead Source</div>
                    </div>
                  </div>

                  {/* Important Dates */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Important Dates</h4>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created:</span>
                        <span>{contact.createdAt ? new Date(contact.createdAt).toLocaleDateString() : "N/A"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Last Updated:</span>
                        <span>{contact.updatedAt ? new Date(contact.updatedAt).toLocaleDateString() : "N/A"}</span>
                      </div>
                      {contact.firstConversionDate && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">First Conversion:</span>
                          <span>{new Date(contact.firstConversionDate).toLocaleDateString()}</span>
                        </div>
                      )}
                      {contact.closeDate && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Close Date:</span>
                          <span>{new Date(contact.closeDate).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="company">
            {contact.company ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Building2 className="h-5 w-5" />
                    Company Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <div>
                        <h3 className="font-semibold text-lg">{contact.company.name}</h3>
                        {contact.company.industry && (
                          <p className="text-muted-foreground">{contact.company.industry}</p>
                        )}
                      </div>

                      {contact.company.description && (
                        <div>
                          <h4 className="font-medium mb-1">Description</h4>
                          <p className="text-sm text-muted-foreground">{contact.company.description}</p>
                        </div>
                      )}

                      {contact.company.website && (
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-muted-foreground" />
                          <a
                            href={contact.company.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:underline flex items-center gap-1"
                          >
                            {contact.company.website}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}

                      {contact.company.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          <span>{contact.company.phone}</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      {contact.company.employeeCount && (
                        <div className="text-center p-4 bg-muted rounded-lg">
                          <div className="text-2xl font-bold text-primary">
                            {contact.company.employeeCount.toLocaleString()}
                          </div>
                          <div className="text-sm text-muted-foreground">Employees</div>
                        </div>
                      )}

                      {(contact.company.city || contact.company.state || contact.company.country) && (
                        <div>
                          <h4 className="font-medium mb-2">Company Location</h4>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">
                              {[contact.company.city, contact.company.state, contact.company.country]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </div>
                          {contact.company.address && (
                            <p className="text-sm text-muted-foreground mt-1 ml-6">
                              {contact.company.address}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center text-muted-foreground py-8">
                    <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No company information available</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="bookings">
            <ContactBookings contactId={contact.id} />
          </TabsContent>

          <TabsContent value="journey">
            <ContactLifecycleJourneyComponent contactId={contact.id} showSearch={false} />
          </TabsContent>

          <TabsContent value="hubspot">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  HubSpot Integration Data
                </CardTitle>
                <CardDescription>
                  Raw data synchronized from HubSpot CRM
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* HubSpot Identifiers */}
                  <div className="space-y-3">
                    <h4 className="font-medium">HubSpot Identifiers</h4>
                    <div className="space-y-2 text-sm">
                      {contact.hubspotId && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">HubSpot ID:</span>
                          <span className="font-mono">{contact.hubspotId}</span>
                        </div>
                      )}
                      {contact.companyId && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Company ID:</span>
                          <span className="font-mono">{contact.companyId}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sync Information */}
                  <div className="space-y-3">
                    <h4 className="font-medium">Synchronization</h4>
                    <div className="space-y-2 text-sm">
                      {contact.hubspotCreatedAt && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">HubSpot Created:</span>
                          <span>{new Date(contact.hubspotCreatedAt).toLocaleDateString()}</span>
                        </div>
                      )}
                      {contact.hubspotUpdatedAt && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">HubSpot Updated:</span>
                          <span>{new Date(contact.hubspotUpdatedAt).toLocaleDateString()}</span>
                        </div>
                      )}
                      {contact.lastSyncedAt && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Last Synced:</span>
                          <span>{new Date(contact.lastSyncedAt).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Custom Properties */}
                {contact.customProperties && Object.keys(contact.customProperties).length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-medium">Custom Properties</h4>
                    <div className="bg-muted p-4 rounded-lg">
                      <pre className="text-sm overflow-x-auto">
                        {JSON.stringify(contact.customProperties, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}

                {/* External Links */}
                {contact.hubspotId && (
                  <div className="pt-4 border-t">
                    <Button variant="outline" size="sm" className="text-blue-500 hover:text-blue-600" asChild>
                      <a
                        href={`https://app.hubspot.com/contacts/48336077/contact/${contact.hubspotId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        View in HubSpot
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
