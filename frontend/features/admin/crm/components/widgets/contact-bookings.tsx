"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, Clock, MapPin, Video, Phone, Users } from "lucide-react"
import { format } from "date-fns"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

interface CalBooking {
  id: string
  calBookingId: string
  title: string
  description?: string
  status: "created" | "confirmed" | "canceled" | "rejected" | "rescheduled" | "completed"
  startTime: string
  endTime: string
  duration: string
  timeZone: string
  attendeeName: string
  attendeeEmail: string
  location?: string
  meetingUrl?: string
  createdAt: string
  updatedAt: string
}

interface ContactBookingsProps {
  contactId: string
}

export default function ContactBookings({ contactId }: ContactBookingsProps) {
  const [bookings, setBookings] = useState<CalBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchBookings() {
      try {
        const response = await fetchWithAuthClient(`/api/admin/crm/cal/bookings/contact/${contactId}`)
        const data = await response.json()
        
        if (data.success) {
          setBookings(data.data)
        } else {
          setError(data.error || "Failed to fetch bookings")
        }
      } catch (err) {
        console.error("Error fetching bookings:", err)
        setError("Failed to fetch bookings")
      } finally {
        setLoading(false)
      }
    }

    if (contactId) {
      fetchBookings()
    }
  }, [contactId])

  const getStatusColor = (status: CalBooking["status"]) => {
    switch (status) {
      case "confirmed":
        return "bg-green-500"
      case "canceled":
        return "bg-red-500"
      case "rejected":
        return "bg-orange-500"
      case "rescheduled":
        return "bg-yellow-500"
      case "completed":
        return "bg-gray-500"
      default:
        return "bg-blue-500"
    }
  }

  const getLocationIcon = (location?: string, meetingUrl?: string) => {
    if (meetingUrl) {
      return <Video className="h-4 w-4" />
    }
    if (location?.toLowerCase().includes("phone")) {
      return <Phone className="h-4 w-4" />
    }
    return <MapPin className="h-4 w-4" />
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cal.com Bookings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-muted-foreground">
            Loading bookings...
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cal.com Bookings</CardTitle>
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
          Cal.com Bookings
        </CardTitle>
        <CardDescription>
          Meeting history and upcoming bookings
        </CardDescription>
      </CardHeader>
      <CardContent>
        {bookings.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No bookings found for this contact
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const isPast = new Date(booking.startTime) < new Date()
              
              return (
                <div
                  key={booking.id}
                  className={`border rounded-lg p-4 ${
                    isPast ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium">{booking.title}</h4>
                      {booking.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {booking.description}
                        </p>
                      )}
                    </div>
                    <Badge className={getStatusColor(booking.status)}>
                      {booking.status}
                    </Badge>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>
                        {format(new Date(booking.startTime), "PPp")} ({booking.duration} min)
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="h-4 w-4" />
                      <span>{booking.attendeeName}</span>
                    </div>

                    {(booking.location || booking.meetingUrl) && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        {getLocationIcon(booking.location, booking.meetingUrl)}
                        <span>
                          {booking.meetingUrl ? (
                            <a
                              href={booking.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:underline"
                            >
                              Join Meeting
                            </a>
                          ) : (
                            booking.location
                          )}
                        </span>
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