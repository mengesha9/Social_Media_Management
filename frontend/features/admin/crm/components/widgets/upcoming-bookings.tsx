"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, Clock, Users, Video, ExternalLink } from "lucide-react"
import { format } from "date-fns"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

interface CalBooking {
  booking: {
    id: string
    calBookingId: string
    hubspotContactId?: string
    title: string
    description?: string
    status: string
    startTime: string
    endTime: string
    duration: string
    attendeeName: string
    attendeeEmail: string
    meetingUrl?: string
    location?: string
  }
  contact: {
    id: string
    email: string
    firstName?: string
    lastName?: string
    companyName?: string
    lifecycleStage?: string
    hubspotId?: string
  }
}

export default function UpcomingBookings() {
  const [bookings, setBookings] = useState<CalBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchUpcomingBookings() {
      try {
        const response = await fetchWithAuthClient("/api/admin/crm/cal/bookings/upcoming")
        const data = await response.json()
        
        if (data.success) {
          setBookings(data.data)
        } else {
          setError(data.error || "Failed to fetch upcoming bookings")
        }
      } catch (err) {
        console.error("Error fetching upcoming bookings:", err)
        setError("Failed to fetch upcoming bookings")
      } finally {
        setLoading(false)
      }
    }

    fetchUpcomingBookings()
  }, [])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Upcoming Bookings
          </CardTitle>
          <CardDescription>Next scheduled meetings from Cal.com</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-muted-foreground">
            Loading upcoming bookings...
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Upcoming Bookings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-red-500">
            {error}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Upcoming Bookings
        </CardTitle>
        <CardDescription>Next scheduled meetings from Cal.com</CardDescription>
      </CardHeader>
      <CardContent>
        {bookings.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No upcoming bookings scheduled
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map(({ booking, contact }) => {
              const startDate = new Date(booking.startTime)
              const isToday = startDate.toDateString() === new Date().toDateString()
              const isTomorrow = startDate.toDateString() === 
                new Date(Date.now() + 24 * 60 * 60 * 1000).toDateString()
              
              return (
                <div
                  key={booking.id}
                  className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium">{booking.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        {isToday && (
                          <Badge variant="default" className="text-xs">
                            Today
                          </Badge>
                        )}
                        {isTomorrow && (
                          <Badge variant="secondary" className="text-xs">
                            Tomorrow
                          </Badge>
                        )}
                        {contact?.lifecycleStage && (
                          <Badge variant="outline" className="text-xs">
                            {contact.lifecycleStage}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>
                        {format(startDate, isToday || isTomorrow ? "p" : "PPp")}
                        {" "}({booking.duration} min)
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>
                        {contact?.firstName || contact?.lastName
                          ? `${contact.firstName || ""} ${contact.lastName || ""}`.trim()
                          : booking.attendeeName}
                        {contact?.companyName && (
                          <span className="text-xs ml-1">
                            ({contact.companyName})
                          </span>
                        )}
                      </span>
                    </div>

                    {booking.meetingUrl && (
                      <div className="flex items-center gap-2">
                        <Video className="h-4 w-4 text-muted-foreground" />
                        <a
                          href={booking.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline flex items-center gap-1"
                        >
                          Join Meeting
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
} 