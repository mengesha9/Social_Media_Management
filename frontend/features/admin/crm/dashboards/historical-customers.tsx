"use client"

import React, { useState, useEffect, useCallback } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Info,
  User,
  Mail,
  Calendar,
} from "lucide-react"

interface HistoricalCustomer {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  fullName: string
  lifecycleStage: string
  createdAt: string
  updatedAt: string
  hasUserAccount: boolean
  user: {
    id: string
    fullName: string | null
    createdAt: string
    plan: string | null
  } | null
}

export function HistoricalCustomers() {
  const [customers, setCustomers] = useState<HistoricalCustomer[]>([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(50)

  const fetchHistoricalCustomers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        sortBy: "updatedAt",
        sortOrder: "desc",
        includeUsers: "true",
        lifecycleStage: "customer,churned_customer,paused_customer"
      })

      const response = await fetch(`/api/admin/crm/contacts?${params.toString()}`)
      const data = await response.json()

      if (data.success && data.data) {
        const formattedCustomers = data.data.map((customer: any) => ({
          id: customer.id,
          email: customer.email,
          firstName: customer.firstName,
          lastName: customer.lastName,
          fullName: `${customer.firstName || ""} ${customer.lastName || ""}`.trim() || customer.email,
          lifecycleStage: customer.lifecycleStage,
          createdAt: customer.createdAt,
          updatedAt: customer.updatedAt,
          hasUserAccount: Boolean(customer.userId),
          user: customer.userId ? {
            id: customer.userId,
            fullName: customer.userFullName,
            createdAt: customer.userCreatedAt,
            plan: customer.userPlan,
          } : null,
        }))

        setCustomers(formattedCustomers)
        setTotal(data.total || 0)
      }
    } catch (error) {
      console.error("Failed to fetch historical customers:", error)
    } finally {
      setLoading(false)
    }
  }, [page, limit])

  useEffect(() => {
    fetchHistoricalCustomers()
  }, [fetchHistoricalCustomers])

  const getLifecycleColor = (stage: string) => {
    switch (stage) {
      case "customer":
        return "bg-green-100 text-green-800"
      case "churned_customer":
        return "bg-red-100 text-red-800"
      case "paused_customer":
        return "bg-amber-100 text-amber-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getLifecycleLabel = (stage: string) => {
    switch (stage) {
      case "customer":
        return "Active"
      case "churned_customer":
        return "Churned"
      case "paused_customer":
        return "Paused"
      default:
        return stage.replace(/_/g, " ")
    }
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-2xl">Historical Customers</CardTitle>
            <CardDescription>
              Here is a table of all our customers to date
            </CardDescription>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Info className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>This table shows all contacts who are currently or have been customers, including active customers, paused subscriptions, and churned accounts.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {customers.length} of {total} historical customers
            </p>
          </div>

          <div className="rounded-md border relative overflow-hidden">
            {loading && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Last Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.length === 0 && !loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No historical customers found
                      </TableCell>
                    </TableRow>
                  ) : (
                    customers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span>{customer.fullName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{customer.email}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getLifecycleColor(customer.lifecycleStage)}>
                            {getLifecycleLabel(customer.lifecycleStage)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={customer.hasUserAccount ? "default" : "secondary"}>
                            {customer.hasUserAccount ? "Active" : "No Account"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {customer.user?.plan ? (
                            <Badge variant="outline">{customer.user.plan}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{formatDate(customer.updatedAt)}</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages || loading}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}