"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { ChevronLeft, ChevronRight, Info, Loader2, Mail, User } from "lucide-react"
import { useCallback, useEffect, useState } from "react"

interface Customer {
  id: string
  email: string
  fullName: string
  plan?: string | null
  createdAt: string
  customerType: string
  isTrialExpired?: boolean
  displayName: string
  lifecycleStage?: string
  updatedAt?: string
  status?: string
  agentName?: string
}

interface AdditionalColumn {
  key: string
  label: string
  accessor: keyof Customer
}

interface CustomerSegmentProps {
  title: string
  description: string
  tooltip: string
  segment:
    | "active"
    | "churned"
    | "paused"
    | "historical"
    | "lost"
    | "free"
    | "pro"
    | "trial"
    | "standard"
    | "running"
  badgeColor: string
  statusLabel: string
  additionalColumns?: AdditionalColumn[]
}

export function CustomerSegment({
  title,
  description,
  tooltip,
  segment,
  badgeColor,
  statusLabel,
  additionalColumns = [],
}: CustomerSegmentProps) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(25)

  const fetchCustomers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        segment,
        page: page.toString(),
        limit: limit.toString(),
        sortBy: "createdAt",
        sortOrder: "desc",
      })

      const response = await fetch(`/api/admin/crm/dashboard/customers?${params.toString()}`)
      const data = await response.json()

      if (data.success && data.data) {
        setCustomers(data.data)
        setTotal(data.total || 0)
      }
    } catch (error) {
      console.error(`Failed to fetch ${title.toLowerCase()}:`, error)
    } finally {
      setLoading(false)
    }
  }, [page, limit, segment, title])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  const totalPages = Math.ceil(total / limit)

  return (
    <Card className="flex min-h-[400px] w-full flex-col sm:min-h-[450px] lg:h-[500px]">
      <CardHeader className="flex-shrink-0 pb-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base sm:text-lg">{title}</CardTitle>
            <CardDescription className="text-xs sm:text-sm">{description}</CardDescription>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9">
                  <Info className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-fit">
                <p>{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-full flex-col space-y-4">
          <div className="flex flex-shrink-0 items-center justify-between">
            <p className="text-muted-foreground text-sm">
              {total} {total === 1 ? "user" : "users"} total
            </p>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden rounded-md border">
            {loading && (
              <div className="bg-background/80 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-sm">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            )}
            <div className="h-full overflow-auto">
              <Table>
                <TableHeader className="bg-background sticky top-0">
                  <TableRow>
                    <TableHead className="text-xs sm:text-sm">Name</TableHead>
                    <TableHead className="hidden text-xs sm:table-cell sm:text-sm">Email</TableHead>
                    {additionalColumns.map((column) => (
                      <TableHead key={column.key} className="text-xs sm:text-sm">
                        {column.label}
                      </TableHead>
                    ))}
                    <TableHead className="text-xs sm:text-sm">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.length === 0 && !loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={3 + additionalColumns.length}
                        className="text-muted-foreground py-8 text-center"
                      >
                        No customers found
                      </TableCell>
                    </TableRow>
                  ) : (
                    customers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell className="font-medium">
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-1 sm:gap-2">
                              <User className="text-muted-foreground h-3 w-3 shrink-0" />
                              <span className="max-w-[100px] truncate text-xs sm:max-w-[120px] sm:text-sm">
                                {customer.displayName}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 sm:hidden">
                              <Mail className="text-muted-foreground h-3 w-3 shrink-0" />
                              <span className="max-w-[150px] truncate text-xs">
                                {customer.email}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <div className="flex items-center gap-2">
                            <Mail className="text-muted-foreground h-3 w-3 shrink-0" />
                            <span className="max-w-[150px] truncate text-xs lg:max-w-[200px]">
                              {customer.email}
                            </span>
                          </div>
                        </TableCell>
                        {additionalColumns.map((column) => (
                          <TableCell key={column.key}>
                            <span className="text-xs sm:text-sm">
                              {customer[column.accessor] || "-"}
                            </span>
                          </TableCell>
                        ))}
                        <TableCell>
                          {segment === "active" && customer.plan ? (
                            <Badge
                              variant={
                                customer.plan === "pro"
                                  ? "default"
                                  : customer.plan === "standard"
                                    ? "default"
                                    : customer.plan === "trial"
                                      ? "outline"
                                      : "secondary"
                              }
                              className="text-xs capitalize"
                            >
                              {customer.plan}
                              {customer.isTrialExpired && " (Expired)"}
                            </Badge>
                          ) : segment === "free" ? (
                            <Badge variant="secondary" className="text-xs">
                              Free
                            </Badge>
                          ) : segment === "pro" ? (
                            <Badge variant="default" className="text-xs">
                              Pro
                            </Badge>
                          ) : segment === "trial" ? (
                            <Badge variant="outline" className="text-xs">
                              Trial
                              {customer.isTrialExpired && " (Expired)"}
                            </Badge>
                          ) : segment === "churned" ? (
                            <Badge variant="destructive" className="text-xs">
                              Churned
                            </Badge>
                          ) : segment === "paused" ? (
                            <Badge variant="secondary" className="text-xs">
                              Paused
                            </Badge>
                          ) : segment === "lost" ? (
                            <Badge variant="outline" className="bg-gray-100 text-xs text-gray-800">
                              Lost
                            </Badge>
                          ) : segment === "standard" ? (
                            <Badge variant="outline" className="bg-gray-100 text-xs text-gray-800">
                              Standard
                            </Badge>
                          ) : segment === "running" ? (
                            <Badge variant="default" className="text-xs">
                              Running
                            </Badge>
                          ) : (
                            <Badge
                              variant={
                                customer.status === "paused"
                                  ? "secondary"
                                  : customer.status === "churned"
                                    ? "destructive"
                                    : customer.plan === "pro" ||
                                        customer.plan === "agency" ||
                                        customer.plan === "standard"
                                      ? "default"
                                      : customer.plan === "trial"
                                        ? "outline"
                                        : "secondary"
                              }
                              className="text-xs capitalize"
                            >
                              {customer.status === "paused"
                                ? "Paused"
                                : customer.status === "churned"
                                  ? "Churned"
                                  : customer.plan || "Free"}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-shrink-0 items-center justify-between">
              <div className="text-muted-foreground text-xs">
                Page {page} of {totalPages}
              </div>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1 || loading}
                  className="h-7 px-2"
                >
                  <ChevronLeft className="h-3 w-3" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages || loading}
                  className="h-7 px-2"
                >
                  <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
