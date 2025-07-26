"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, CheckCircle, XCircle, RefreshCw, Clock } from "lucide-react"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

interface BookingStats {
  total_bookings: number
  confirmed_bookings: number
  canceled_bookings: number
  rescheduled_bookings: number
  upcoming_bookings: number
}

export default function BookingStats() {
  const [stats, setStats] = useState<BookingStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await fetchWithAuthClient("/api/admin/crm/cal/bookings/stats")
        const data = await response.json()
        
        if (data.success) {
          setStats(data.data)
        } else {
          setError(data.error || "Failed to fetch booking statistics")
        }
      } catch (err) {
        console.error("Error fetching booking stats:", err)
        setError("Failed to fetch booking statistics")
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [])

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Loading...</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">-</div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error || !stats) {
    return null
  }

  const statCards = [
    {
      title: "Total Bookings",
      value: stats.total_bookings,
      icon: Calendar,
      color: "text-blue-500",
    },
    {
      title: "Confirmed",
      value: stats.confirmed_bookings,
      icon: CheckCircle,
      color: "text-green-500",
    },
    {
      title: "Canceled",
      value: stats.canceled_bookings,
      icon: XCircle,
      color: "text-red-500",
    },
    {
      title: "Rescheduled",
      value: stats.rescheduled_bookings,
      icon: RefreshCw,
      color: "text-yellow-500",
    },
    {
      title: "Upcoming",
      value: stats.upcoming_bookings,
      icon: Clock,
      color: "text-purple-500",
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      {statCards.map((stat) => {
        const Icon = stat.icon
        return (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
} 