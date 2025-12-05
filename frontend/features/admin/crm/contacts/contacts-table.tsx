"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Search,
  User,
  XCircle,
} from "lucide-react"
import { useCallback, useEffect, useState } from "react"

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
    return sortOrder === "asc" ? (
      <ArrowUp className="ml-2 h-3 w-3" />
    ) : (
      <ArrowDown className="ml-2 h-3 w-3" />
    )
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
            <div className="relative max-w-sm flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <Input
                placeholder="Search by name, email, or job title..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              value={lifecycleStage}
              onValueChange={(value) => {
                setLifecycleStage(value)
                setPage(1)
              }}
            >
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

            <Select
              value={hasUserFilter}
              onValueChange={(value) => {
                setHasUserFilter(value)
                setPage(1)
              }}
            >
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
            <p className="text-muted-foreground text-sm">
              Showing {contacts.length} of {total} contacts
            </p>
          </div>
        </div>

        {/* Table */}
        <div className="relative overflow-hidden rounded-md border">
          {loading && (
            <div className="bg-background/80 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-sm">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
          <div className="-mx-4 overflow-x-auto sm:mx-0">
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
                      <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                        No contacts found
                      </TableCell>
                    </TableRow>
                  ) : (
                    contacts.map((contact) => (
                      <TableRow
                        key={contact.id}
                        className="hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => onContactSelect?.(contact)}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <User className="text-muted-foreground h-4 w-4 shrink-0" />
                            <div className="min-w-0">
                              <div className="truncate">{contact.fullName}</div>
                              {contact.phone && (
                                <div className="text-muted-foreground flex items-center gap-1 text-xs">
                                  <Phone className="h-3 w-3" />
                                  <span className="truncate">{contact.phone}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="text-muted-foreground h-4 w-4 shrink-0" />
                            <span className="block max-w-[200px] truncate text-sm sm:max-w-none">
                              {contact.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          {contact.jobTitle && (
                            <div className="flex items-center gap-2">
                              <Building2 className="text-muted-foreground h-4 w-4" />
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
                              <MapPin className="text-muted-foreground h-4 w-4" />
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
                                <div className="text-muted-foreground text-xs">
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
                              <XCircle className="text-muted-foreground h-4 w-4" />
                              <span className="text-muted-foreground text-sm">No Account</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Calendar className="text-muted-foreground h-4 w-4" />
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
          <div className="mt-4 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="text-muted-foreground text-sm">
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
