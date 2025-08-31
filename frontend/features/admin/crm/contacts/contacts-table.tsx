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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  User,
  Mail,
  Phone,
  Building2,
  MapPin,
  Calendar,
  CheckCircle2,
  XCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react"

interface ContactsTableProps {
  className?: string
  onContactSelect?: (contact: Contact) => void
}

interface Contact {
  id: string
  hubspotId: string | null
  email: string
  firstName: string | null
  lastName: string | null
  fullName: string
  phone: string | null
  jobTitle: string | null
  lifecycleStage: string | null
  leadSource: string | null
  hubspotScore: number | null
  website: string | null
  linkedinUrl: string | null
  twitterUrl: string | null
  city: string | null
  state: string | null
  country: string | null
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

const lifecycleStages = [
  { value: "all", label: "All Stages" },
  { value: "lead", label: "Lead" },
  { value: "customer", label: "Customer" },
  { value: "demo", label: "Demo" },
  { value: "discover", label: "Discover" },
  { value: "quickchat", label: "Quick Chat" },
  { value: "hiring", label: "Hiring" },
  { value: "networking", label: "Networking" },
  { value: "internal", label: "Internal" },
  { value: "future", label: "Future" },
  { value: "churned_customer", label: "Churned Customer" },
  { value: "paused_customer", label: "Paused Customer" },
  { value: "catchall", label: "Catchall" },
  { value: "other", label: "Other" },
]

const userAccountFilter = [
  { value: "all", label: "All Contacts" },
  { value: "true", label: "Has User Account" },
  { value: "false", label: "No User Account" },
]

export function ContactsTable({ className, onContactSelect }: ContactsTableProps) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(50)
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [lifecycleStage, setLifecycleStage] = useState("all")
  const [hasUserFilter, setHasUserFilter] = useState("all")
  const [sortBy, setSortBy] = useState("createdAt")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")

  const fetchContacts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        sortBy,
        sortOrder,
        includeUsers: "true",
      })

      if (searchQuery) params.set("search", searchQuery)
      if (lifecycleStage !== "all") params.set("lifecycleStage", lifecycleStage)
      if (hasUserFilter !== "all") params.set("hasUser", hasUserFilter)

      const response = await fetch(`/api/admin/crm/contacts?${params.toString()}`)
      const data = await response.json()

      if (data.success) {
        setContacts(data.data)
        setTotal(data.total)
      }
    } catch (error) {
      console.error("Failed to fetch contacts:", error)
    } finally {
      setLoading(false)
    }
  }, [page, limit, searchQuery, lifecycleStage, hasUserFilter, sortBy, sortOrder])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput)
      setPage(1)
    }, 1000)

    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    fetchContacts()
  }, [fetchContacts])

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortBy(field)
      setSortOrder("asc")
    }
  }

  const SortIcon = ({ field }: { field: string }) => {
    if (sortBy !== field) return <ArrowUpDown className="ml-2 h-3 w-3" />
    return sortOrder === "asc" ? 
      <ArrowUp className="ml-2 h-3 w-3" /> : 
      <ArrowDown className="ml-2 h-3 w-3" />
  }

  const getLifecycleColor = (stage: string | null) => {
    const colors: Record<string, string> = {
      lead: "bg-blue-100 text-blue-800",
      customer: "bg-green-100 text-green-800",
      demo: "bg-purple-100 text-purple-800",
      discover: "bg-indigo-100 text-indigo-800",
      quickchat: "bg-yellow-100 text-yellow-800",
      hiring: "bg-pink-100 text-pink-800",
      networking: "bg-cyan-100 text-cyan-800",
      internal: "bg-gray-100 text-gray-800",
      future: "bg-orange-100 text-orange-800",
      churned_customer: "bg-red-100 text-red-800",
      paused_customer: "bg-amber-100 text-amber-800",
      catchall: "bg-slate-100 text-slate-800",
      other: "bg-gray-100 text-gray-800",
    }
    return colors[stage || ""] || "bg-gray-100 text-gray-800"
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
    <Card className={`${className} w-full overflow-hidden`}>
      <CardHeader className="pb-4">
        <CardTitle>All Contacts</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Filters */}
        <div className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or job title..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>
            
            <Select value={lifecycleStage} onValueChange={(value) => {
              setLifecycleStage(value)
              setPage(1)
            }}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Lifecycle Stage" />
              </SelectTrigger>
              <SelectContent>
                {lifecycleStages.map((stage) => (
                  <SelectItem key={stage.value} value={stage.value}>
                    {stage.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={hasUserFilter} onValueChange={(value) => {
              setHasUserFilter(value)
              setPage(1)
            }}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="User Account" />
              </SelectTrigger>
              <SelectContent>
                {userAccountFilter.map((filter) => (
                  <SelectItem key={filter.value} value={filter.value}>
                    {filter.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {contacts.length} of {total} contacts
            </p>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-md border relative overflow-hidden">
          {loading && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
            <Table className="min-w-[800px]">
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 hover:bg-transparent"
                    onClick={() => handleSort("firstName")}
                  >
                    Name
                    <SortIcon field="firstName" />
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 hover:bg-transparent"
                    onClick={() => handleSort("email")}
                  >
                    Email
                    <SortIcon field="email" />
                  </Button>
                </TableHead>
                <TableHead className="hidden lg:table-cell">Job Title</TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 hover:bg-transparent"
                    onClick={() => handleSort("lifecycleStage")}
                  >
                    Stage
                    <SortIcon field="lifecycleStage" />
                  </Button>
                </TableHead>
                <TableHead className="hidden md:table-cell">Location</TableHead>
                <TableHead className="hidden sm:table-cell">User Account</TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 hover:bg-transparent"
                    onClick={() => handleSort("createdAt")}
                  >
                    Created
                    <SortIcon field="createdAt" />
                  </Button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.length === 0 && !loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No contacts found
                  </TableCell>
                </TableRow>
              ) : (
                contacts.map((contact) => (
                  <TableRow 
                    key={contact.id} 
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => onContactSelect?.(contact)}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <div className="truncate">{contact.fullName}</div>
                          {contact.phone && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              <span className="truncate">{contact.phone}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="text-sm truncate block max-w-[200px] sm:max-w-none">{contact.email}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {contact.jobTitle && (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{contact.jobTitle}</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {contact.lifecycleStage && (
                        <Badge className={getLifecycleColor(contact.lifecycleStage)}>
                          {contact.lifecycleStage.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {(contact.city || contact.state || contact.country) && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">
                            {[contact.city, contact.state, contact.country]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {contact.hasUserAccount ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                            <span className="text-sm text-green-600">Active</span>
                          </div>
                          {contact.user && (
                            <div className="text-xs text-muted-foreground">
                              {contact.user.plan && (
                                <Badge variant="outline" className="text-xs">
                                  {contact.user.plan}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <XCircle className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">No Account</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{formatDate(contact.createdAt)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            </Table>
            </div>
          </div>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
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
                <span className="hidden sm:inline">Previous</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages || loading}
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}