"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { toast } from "@/utils/toast"
import {
  CheckCircle,
  ChevronRight,
  Clock,
  ExternalLinkIcon,
  FilterIcon,
  LoaderIcon,
  MessageCircle,
  RefreshCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserIcon,
  Users,
} from "lucide-react"
import React, { useEffect, useMemo, useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

type Lead = {
  id: string
  agentId: string
  twitterUserId: string
  twitterUsername: string
  source: "like" | "reply" | "quote" | "mention" | "timeline"
  enrichmentStatus: "pending" | "enriching" | "enriched" | "failed"
  profileData?: {
    username: string
    userId: string
    bio?: string
    sampleTweet?: {
      text: string
      likes: number
      retweets: number
      replies: number
      views?: number
      timestamp: string
    }
  }
  enrichmentData?: {
    followerCount?: number
    engagementRate?: number
    topTopics?: string[]
    conversationStarters?: string[]
    keyInsights?: string[]
    tweetCount?: number
  }
  characterId?: string
  lastInteractionAt: string
  enrichedAt?: string
  createdAt: string
}

type EnrichmentJob = {
  id: string
  leadId: string
  status: "enriching" | "enriched" | "failed"
  progressData: Array<{
    label: string
    name: string
    progress: number
    error?: string
  }>
  errorDetails?: {
    message: string
    stack?: string
  }
  createdAt: string
  completedAt?: string
}

type LeadFilters = {
  enrichmentStatus: ("pending" | "enriching" | "enriched" | "failed")[]
  engagementSort: "none" | "highest" | "lowest"
}

interface AgentLeadsProps {
  searchQuery?: string
}

export default function AgentLeads({ searchQuery = "" }: AgentLeadsProps) {
  const { agentData } = useAgentAnalytics()
  const [leads, setLeads] = useState<Lead[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isExtracting, setIsExtracting] = useState(false)
  const [enrichmentJobs, setEnrichmentJobs] = useState<Record<string, EnrichmentJob>>({})
  const [clickedEnrichLeads, setClickedEnrichLeads] = useState<Set<string>>(new Set())
  const [expandedLeads, setExpandedLeads] = useState<Set<string>>(new Set())
  const [filters, setFilters] = useState<LeadFilters>({
    enrichmentStatus: ["pending", "enriching", "enriched", "failed"],
    engagementSort: "none",
  })

  const fetchLeads = async () => {
    try {
      setIsLoading(true)
      const response = await fetch(`/api/leads?agentId=${agentData.id}`)
      if (!response.ok) throw new Error("Failed to fetch leads")
      const data = await response.json()
      const leads = data.leads || []
      console.log(`[AgentLeads] Fetched ${leads.length} leads, checking for ongoing enrichments`)

      // Check for any leads that might be enriching and start polling
      leads.forEach((lead: Lead) => {
        if (lead.enrichmentStatus === "enriching") {
          console.log(
            `[AgentLeads] Found lead ${lead.id} (@${lead.twitterUsername}) still enriching, starting polling`,
          )
          // Start polling for leads that are still enriching
          pollEnrichmentProgress(lead.id)
        }
      })

      setLeads(leads)
    } catch (error) {
      console.error("Error fetching leads:", error)
      toast({
        title: "Failed to load leads",
        description: "Please try refreshing the page",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const extractLeads = async () => {
    try {
      setIsExtracting(true)
      const response = await fetch(`/api/sigma-engine/leads/extract/${agentData.id}`, {
        method: "GET",
      })

      if (!response.ok) throw new Error("Failed to extract leads")

      const data = await response.json()
      toast({
        title: "Leads extracted successfully",
        description: `Found ${data.leads?.length || 0} potential leads`,
      })

      // Refresh the leads list
      await fetchLeads()
    } catch (error) {
      console.error("Error extracting leads:", error)
      toast({
        title: "Failed to extract leads",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsExtracting(false)
    }
  }

  const enrichLead = async (username: string, leadId: string) => {
    // Immediately show loading state
    setClickedEnrichLeads((prev) => new Set(prev).add(leadId))

    try {
      const response = await fetch(`/api/sigma-engine/leads/enrich`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          twitterUsername: username,
          agentId: agentData.id,
          leadSource: "timeline",
        }),
      })

      // Check for 504 Gateway Timeout specifically
      if (response.status === 504) {
        console.log(
          `[AgentLeads] Received 504 Gateway Timeout for @${username}, assuming enrichment is running`,
        )

        toast({
          title: "Enrichment processing",
          description: `Processing @${username}... This may take a few minutes.`,
        })

        // Update lead status to enriching
        setLeads((prev) =>
          prev.map((lead) =>
            lead.id === leadId ? { ...lead, enrichmentStatus: "enriching" as const } : lead,
          ),
        )

        // Start polling immediately for 504 errors
        pollEnrichmentProgress(leadId)
        return
      }

      if (!response.ok) throw new Error(`Failed to start enrichment: ${response.status}`)

      const data = await response.json()
      toast({
        title: "Enrichment started",
        description: `Processing @${username}...`,
      })

      // Update lead status immediately to show enriching state
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === leadId ? { ...lead, enrichmentStatus: "enriching" as const } : lead,
        ),
      )

      // Start polling for progress
      pollEnrichmentProgress(data.leadId || leadId)
    } catch (error) {
      // Check if this is a timeout or network error - enrichment might still be running
      const isTimeoutError =
        error instanceof Error &&
        (error.message.includes("timeout") ||
          error.message.includes("Headers Timeout") ||
          error.message.includes("NetworkError") ||
          error.message.includes("Failed to fetch"))

      if (isTimeoutError) {
        toast({
          title: "Enrichment processing",
          description: `Processing @${username}... This may take a few minutes.`,
        })

        // Update lead status to enriching and start polling anyway
        setLeads((prev) =>
          prev.map((lead) =>
            lead.id === leadId ? { ...lead, enrichmentStatus: "enriching" as const } : lead,
          ),
        )

        // Start polling to check if enrichment is actually running
        console.log(`[AgentLeads] Starting polling after timeout/network error - leadId: ${leadId}`)
        pollEnrichmentProgress(leadId)
      } else {
        toast({
          title: "Failed to enrich lead",
          description: "Please try again later",
          variant: "destructive",
        })

        // Remove from clicked set on non-timeout error
        setClickedEnrichLeads((prev) => {
          const next = new Set(prev)
          next.delete(leadId)
          return next
        })
      }
    }
  }

  const pollEnrichmentProgress = async (leadId: string) => {
    console.log(`[AgentLeads] Starting polling for lead ${leadId}`)

    let retryCount = 0
    const maxRetries = 3

    // First, immediately check the current status with retries
    const checkInitialStatus = async () => {
      for (let i = 0; i < maxRetries; i++) {
        try {
          const initialResponse = await fetch(`/api/sigma-engine/leads/status/${leadId}`)
          if (initialResponse.ok) {
            const initialData = await initialResponse.json()
            const { lead: initialLead } = initialData

            // If already completed, update immediately and skip polling
            if (
              initialLead &&
              (initialLead.enrichmentStatus === "enriched" ||
                initialLead.enrichmentStatus === "failed")
            ) {
              setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...initialLead } : l)))

              setClickedEnrichLeads((prev) => {
                const next = new Set(prev)
                next.delete(leadId)
                return next
              })

              if (initialLead.enrichmentStatus === "enriched") {
                toast({
                  title: "Enrichment complete",
                  description: `@${initialLead.twitterUsername} has been enriched successfully`,
                })
              }

              return true // Successfully checked, no need to poll
            }
            return false // Need to continue polling
          }
        } catch (error) {
          console.warn(
            `[AgentLeads] Initial status check attempt ${i + 1} failed for lead ${leadId}:`,
            error,
          )
          if (i < maxRetries - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000)) // Wait 1 second before retry
          }
        }
      }
      return false // Continue with polling after retries
    }

    const shouldStopPolling = await checkInitialStatus()
    if (shouldStopPolling) return

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/sigma-engine/leads/status/${leadId}`)

        // Handle 504 errors in status polling - continue polling
        if (response.status === 504) {
          console.log(
            `[AgentLeads] Status check received 504 for lead ${leadId}, continuing to poll`,
          )
          retryCount++
          if (retryCount > 10) {
            // After 10 consecutive failures, check less frequently
            clearInterval(pollInterval)
            setTimeout(() => pollEnrichmentProgress(leadId), 10000) // Retry after 10 seconds
          }
          return
        }

        if (!response.ok) {
          console.log(`[AgentLeads] Status check failed for lead ${leadId}:`, response.status)
          return
        }

        // Reset retry count on successful response
        retryCount = 0

        const data = await response.json()
        const { lead, job } = data

        console.log(`[AgentLeads] Polling update for lead ${leadId}:`, {
          leadStatus: lead?.enrichmentStatus,
          hasJob: !!job,
          hasCharacterId: !!lead?.characterId,
          leadData: lead,
        })

        if (job) {
          setEnrichmentJobs((prev) => ({
            ...prev,
            [leadId]: job,
          }))
        }

        if (lead) {
          setLeads((prev) => {
            const updated = prev.map((l) => (l.id === leadId ? { ...l, ...lead } : l))
            console.log(
              `[AgentLeads] Updated leads state for ${leadId}`,
              updated.find((l) => l.id === leadId),
            )
            return updated
          })

          // Stop polling if enrichment is complete or failed
          if (lead.enrichmentStatus === "enriched" || lead.enrichmentStatus === "failed") {
            console.log(
              `[AgentLeads] Enrichment completed for lead ${leadId} with status: ${lead.enrichmentStatus}`,
            )
            clearInterval(pollInterval)
            setEnrichmentJobs((prev) => {
              const { [leadId]: removed, ...rest } = prev
              return rest
            })

            // Clear clicked state when job completes
            setClickedEnrichLeads((prev) => {
              const next = new Set(prev)
              next.delete(leadId)
              return next
            })

            if (lead.enrichmentStatus === "enriched") {
              toast({
                title: "Enrichment complete",
                description: `@${lead.twitterUsername} has been enriched successfully`,
              })

              // Trigger a refresh of the leads list to ensure we have latest data
              await fetchLeads()
            } else if (lead.enrichmentStatus === "failed") {
              toast({
                title: "Enrichment failed",
                description: `Failed to enrich @${lead.twitterUsername}. Please try again.`,
                variant: "destructive",
              })
            }
          }
        }
      } catch (error) {
        console.error("Error polling enrichment progress:", error)
        retryCount++
      }
    }, 2000)

    // Clean up after 10 minutes (extended to handle slow enrichments)
    setTimeout(() => {
      console.log(`[AgentLeads] Stopping polling for lead ${leadId} after timeout`)
      clearInterval(pollInterval)

      // Clear clicked state on timeout
      setClickedEnrichLeads((prev) => {
        const next = new Set(prev)
        next.delete(leadId)
        return next
      })

      // Final check after timeout
      fetchLeads()
    }, 600000)
  }

  const openDirectChat = (lead: Lead) => {
    if (!lead.characterId) return

    console.log(`[AgentLeads] Opening direct chat for lead:`, {
      leadId: lead.id,
      twitterUsername: lead.twitterUsername,
      characterId: lead.characterId,
      agentId: lead.agentId,
      enrichmentStatus: lead.enrichmentStatus,
    })

    // Navigate to direct chat with the lead
    window.open(`/chat/lead/${lead.id}`, "_blank")

    toast({
      title: "Opening chat",
      description: `Starting conversation with @${lead.twitterUsername}`,
    })
  }

  const toggleLeadExpansion = (leadId: string) => {
    setExpandedLeads((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(leadId)) {
        newSet.delete(leadId)
      } else {
        newSet.add(leadId)
      }
      return newSet
    })
  }

  // Filter and sort leads based on current filters and search query
  const filteredAndSortedLeads = useMemo(() => {
    let filtered = leads.filter((lead) => filters.enrichmentStatus.includes(lead.enrichmentStatus))

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter((lead) => {
        // Search in username
        if (lead.twitterUsername.toLowerCase().includes(query)) return true

        // Search in bio
        if (lead.profileData?.bio?.toLowerCase().includes(query)) return true

        // Search in sample tweet
        if (lead.profileData?.sampleTweet?.text?.toLowerCase().includes(query)) return true

        // Search in enrichment topics
        if (lead.enrichmentData?.topTopics?.some((topic) => topic.toLowerCase().includes(query)))
          return true

        // Search in conversation starters
        if (
          lead.enrichmentData?.conversationStarters?.some((starter) =>
            starter.toLowerCase().includes(query),
          )
        )
          return true

        // Search in key insights
        if (
          lead.enrichmentData?.keyInsights?.some((insight) => insight.toLowerCase().includes(query))
        )
          return true

        return false
      })
    }

    // Sort by engagement if requested
    if (filters.engagementSort !== "none") {
      filtered = filtered.sort((a, b) => {
        const aEngagement = a.enrichmentData?.engagementRate || 0
        const bEngagement = b.enrichmentData?.engagementRate || 0

        if (filters.engagementSort === "highest") {
          return bEngagement - aEngagement
        } else {
          return aEngagement - bEngagement
        }
      })
    }

    return filtered
  }, [leads, filters, searchQuery])

  useEffect(() => {
    if (agentData.id) {
      fetchLeads()
    }
  }, [agentData.id])

  const getStatusBadge = (status: Lead["enrichmentStatus"]) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary">Pending</Badge>
      case "enriching":
        return (
          <Badge variant="outline" className="text-blue-600">
            Enriching...
          </Badge>
        )
      case "enriched":
        return (
          <Badge variant="default" className="bg-green-600">
            Enriched
          </Badge>
        )
      case "failed":
        return <Badge variant="destructive">Failed</Badge>
    }
  }

  const getSourceIcon = (source: Lead["source"]) => {
    switch (source) {
      case "like":
        return "❤️"
      case "reply":
        return "💬"
      case "quote":
        return "🔄"
      case "mention":
        return "📢"
      default:
        return "📱"
    }
  }

  const FilterToggle = ({
    icon,
    label,
    onClick,
    isActive,
  }: {
    icon: React.ReactNode
    label: string
    onClick: () => void
    isActive: boolean
  }) => {
    return (
      <div
        className={`flex cursor-pointer items-center gap-2 rounded-sm border px-1.5 py-1 transition-colors duration-100 ${
          isActive
            ? "bg-primary/10 border-primary-border/50 text-foreground"
            : "hover:bg-muted bg-background-secondary"
        }`}
        onClick={onClick}
      >
        <div className="flex size-4 items-center justify-center rounded border">
          <div
            className={`bg-primary size-3 rounded border transition-all duration-100 ${
              isActive ? "scale-100" : "scale-0"
            }`}
          />
        </div>
        <span
          className={`flex items-center gap-1 text-sm transition-colors duration-100 select-none ${
            isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {icon}
          {label}
        </span>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <AnimatedLogoOutline className="h-16 w-16" strokeWidth="8px" />
        <span className="text-muted-foreground">Loading leads...</span>
      </div>
    )
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex items-center justify-end gap-2">
          {leads.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                  <FilterIcon className="size-4" />
                  <span className="hidden sm:inline">Filters</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="end">
                <div className="space-y-4">
                  <div>
                    <h4 className="mb-2 font-medium">Enrichment Status</h4>
                    <div className="flex flex-wrap gap-2">
                      <FilterToggle
                        icon={<Clock className="size-3.5" />}
                        label="Pending"
                        onClick={() => {
                          setFilters((prev) => ({
                            ...prev,
                            enrichmentStatus: prev.enrichmentStatus.includes("pending")
                              ? prev.enrichmentStatus.filter((status) => status !== "pending")
                              : [...prev.enrichmentStatus, "pending"],
                          }))
                        }}
                        isActive={filters.enrichmentStatus.includes("pending")}
                      />
                      <FilterToggle
                        icon={<RefreshCcw className="size-3.5" />}
                        label="Enriching"
                        onClick={() => {
                          setFilters((prev) => ({
                            ...prev,
                            enrichmentStatus: prev.enrichmentStatus.includes("enriching")
                              ? prev.enrichmentStatus.filter((status) => status !== "enriching")
                              : [...prev.enrichmentStatus, "enriching"],
                          }))
                        }}
                        isActive={filters.enrichmentStatus.includes("enriching")}
                      />
                      <FilterToggle
                        icon={<CheckCircle className="size-3.5" />}
                        label="Enriched"
                        onClick={() => {
                          setFilters((prev) => ({
                            ...prev,
                            enrichmentStatus: prev.enrichmentStatus.includes("enriched")
                              ? prev.enrichmentStatus.filter((status) => status !== "enriched")
                              : [...prev.enrichmentStatus, "enriched"],
                          }))
                        }}
                        isActive={filters.enrichmentStatus.includes("enriched")}
                      />
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 font-medium">Sort by Engagement</h4>
                    <div className="flex flex-wrap gap-2">
                      <FilterToggle
                        icon={<TrendingUp className="size-3.5" />}
                        label="Highest First"
                        onClick={() => {
                          setFilters((prev) => ({
                            ...prev,
                            engagementSort: prev.engagementSort === "highest" ? "none" : "highest",
                          }))
                        }}
                        isActive={filters.engagementSort === "highest"}
                      />
                      <FilterToggle
                        icon={<TrendingDown className="size-3.5" />}
                        label="Lowest First"
                        onClick={() => {
                          setFilters((prev) => ({
                            ...prev,
                            engagementSort: prev.engagementSort === "lowest" ? "none" : "lowest",
                          }))
                        }}
                        isActive={filters.engagementSort === "lowest"}
                      />
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
          <Button
            onClick={extractLeads}
            disabled={isExtracting}
            className="flex items-center gap-2"
            size="sm"
          >
            <RefreshCcw className={`size-4 ${isExtracting ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">
              {isExtracting ? "Extracting..." : "Extract Leads"}
            </span>
            <span className="sm:hidden">{isExtracting ? "..." : "Extract"}</span>
          </Button>
        </div>
      </div>

      {leads.length === 0 ? (
        <div className="space-y-4 p-8 text-center">
          <Users className="text-muted-foreground mx-auto size-12" />
          <div>
            <h3 className="text-lg font-medium">No leads found</h3>
            <p className="text-muted-foreground">
              Extract leads from your agent's interactions to get started
            </p>
          </div>
          <Button onClick={extractLeads} disabled={isExtracting}>
            <RefreshCcw className={`mr-2 size-4 ${isExtracting ? "animate-spin" : ""}`} />
            Extract Leads
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-4">
          {filteredAndSortedLeads.map((lead) => {
            const job = enrichmentJobs[lead.id]
            const isExpanded = expandedLeads.has(lead.id)

            return (
              <div
                key={lead.id}
                className="space-y-3 rounded-lg border p-3 transition-shadow hover:shadow-sm sm:space-y-4 sm:p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-2 sm:gap-3">
                    <div className="bg-muted flex size-10 flex-shrink-0 items-center justify-center rounded-full sm:size-12">
                      <img
                        src={`https://unavatar.io/twitter/${lead.twitterUsername}`}
                        alt={`@${lead.twitterUsername}`}
                        className="size-10 rounded-full sm:size-12"
                        onError={(e) => {
                          const target = e.currentTarget as HTMLImageElement
                          const sibling = target.nextElementSibling as HTMLElement
                          target.style.display = "none"
                          sibling.style.display = "flex"
                        }}
                      />
                      <div className="bg-muted hidden size-10 items-center justify-center rounded-full sm:size-12">
                        <UserIcon className="text-muted-foreground size-5 sm:size-6" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-medium sm:text-base">
                          @{lead.twitterUsername}
                        </h3>
                        <a
                          href={`https://twitter.com/${lead.twitterUsername}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLinkIcon className="size-4" />
                        </a>
                      </div>

                      <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <span>
                          {getSourceIcon(lead.source)} {lead.source}
                        </span>
                        <span>•</span>
                        <span>{new Date(lead.lastInteractionAt).toLocaleDateString()}</span>
                      </div>

                      {/* Only show bio for non-enriched leads */}
                      {lead.profileData?.bio && lead.enrichmentStatus !== "enriched" && (
                        <p className="text-muted-foreground line-clamp-2 text-xs sm:text-sm">
                          {lead.profileData.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Status badge and action buttons */}
                  <div className="flex items-center gap-2 self-start sm:gap-3 sm:self-center">
                    {getStatusBadge(lead.enrichmentStatus)}

                    {/* Enrich button for pending leads - or show enriching state */}
                    {(lead.enrichmentStatus === "pending" ||
                      lead.enrichmentStatus === "enriching") && (
                      <Button
                        size="sm"
                        onClick={() => enrichLead(lead.twitterUsername, lead.id)}
                        disabled={
                          lead.enrichmentStatus === "enriching" || clickedEnrichLeads.has(lead.id)
                        }
                        className="flex items-center gap-1.5"
                      >
                        {lead.enrichmentStatus === "enriching" ||
                        clickedEnrichLeads.has(lead.id) ? (
                          <>
                            <LoaderIcon className="text-muted-foreground size-3 animate-spin" />
                            <span className="text-muted-foreground text-xs">Enriching...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="size-3" />
                            <span className="text-xs font-medium">Enrich</span>
                          </>
                        )}
                      </Button>
                    )}

                    {/* Chat button for enriched leads */}
                    {lead.enrichmentStatus === "enriched" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openDirectChat(lead)}
                        className="flex items-center gap-1.5"
                        disabled={!lead.characterId}
                      >
                        <MessageCircle className="size-3" />
                        <span className="text-xs font-medium">
                          {lead.characterId ? "Chat" : "Loading..."}
                        </span>
                      </Button>
                    )}

                    {/* Retry button for failed leads */}
                    {lead.enrichmentStatus === "failed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => enrichLead(lead.twitterUsername, lead.id)}
                        disabled={clickedEnrichLeads.has(lead.id)}
                        className="flex items-center gap-1.5"
                      >
                        {clickedEnrichLeads.has(lead.id) ? (
                          <>
                            <LoaderIcon className="text-muted-foreground size-3 animate-spin" />
                            <span className="text-muted-foreground text-xs">Retrying...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCcw className="size-3" />
                            <span className="text-xs font-medium">Retry</span>
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Sample tweet only for non-enriched leads */}
                {lead.profileData?.sampleTweet && lead.enrichmentStatus !== "enriched" && (
                  <div className="bg-muted/30 border-muted rounded-md border-l-2 p-2 sm:p-3">
                    <p className="mb-2 line-clamp-3 text-xs sm:text-sm">
                      {lead.profileData.sampleTweet.text}
                    </p>
                    <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs sm:gap-4">
                      <span>❤️ {lead.profileData.sampleTweet.likes}</span>
                      <span>🔄 {lead.profileData.sampleTweet.retweets}</span>
                      <span>💬 {lead.profileData.sampleTweet.replies}</span>
                      {lead.profileData.sampleTweet.views && (
                        <span>👁️ {lead.profileData.sampleTweet.views}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Enrichment progress */}
                {job && lead.enrichmentStatus === "enriching" && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-medium sm:text-sm">Enrichment Progress</h4>
                    {job.progressData.map((step) => (
                      <div key={step.name} className="space-y-1">
                        <div className="flex justify-between text-xs sm:text-sm">
                          <span className="text-muted-foreground">{step.label}</span>
                          <span>{Math.round(step.progress * 100)}%</span>
                        </div>
                        <div className="bg-muted h-2 w-full rounded-full">
                          <div
                            className="bg-primary h-2 rounded-full transition-all duration-300"
                            style={{ width: `${step.progress * 100}%` }}
                          />
                        </div>
                        {step.error && <p className="text-destructive text-xs">{step.error}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Enriched leads - clickable to expand/collapse */}
                {lead.enrichmentStatus === "enriched" && (
                  <div className="space-y-1">
                    <div
                      className="hover:bg-muted/30 -mx-1 flex cursor-pointer flex-col gap-2 rounded-lg p-2 transition-all duration-200 ease-in-out sm:flex-row sm:items-center sm:justify-between"
                      onClick={() => toggleLeadExpansion(lead.id)}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`transform transition-transform duration-200 ${isExpanded ? "rotate-90" : ""}`}
                        >
                          <ChevronRight className="text-muted-foreground size-4" />
                        </div>
                        <h4 className="text-xs font-medium sm:text-sm">Enrichment Results</h4>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-4">
                        {/* Basic stats always visible */}
                        {lead.enrichmentData?.tweetCount && lead.enrichmentData?.engagementRate && (
                          <div className="text-muted-foreground flex items-center gap-2 text-xs sm:gap-4">
                            <span className="whitespace-nowrap">
                              {lead.enrichmentData.tweetCount} tweets
                            </span>
                            <span className="whitespace-nowrap">
                              avg: {Math.round(lead.enrichmentData.engagementRate)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Expandable content with animation */}
                    <div
                      className={`overflow-hidden transition-all duration-300 ease-in-out ${
                        isExpanded ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
                      }`}
                    >
                      {lead.enrichmentData && (
                        <div className="space-y-3 pr-2 pl-4 sm:pl-7">
                          {/* Bio in dropdown for enriched leads */}
                          {lead.profileData?.bio && (
                            <div>
                              <p className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
                                {lead.profileData.bio}
                              </p>
                            </div>
                          )}

                          {/* Sample tweet in dropdown for enriched leads */}
                          {lead.profileData?.sampleTweet && (
                            <div className="bg-muted/20 border-muted/50 rounded-lg border p-2 sm:p-3">
                              <p className="mb-2 text-xs leading-relaxed sm:text-sm">
                                {lead.profileData.sampleTweet.text}
                              </p>
                              <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs sm:gap-3">
                                <span>{lead.profileData.sampleTweet.likes} likes</span>
                                <span>{lead.profileData.sampleTweet.retweets} retweets</span>
                                <span>{lead.profileData.sampleTweet.replies} replies</span>
                                {lead.profileData.sampleTweet.views && (
                                  <span>{lead.profileData.sampleTweet.views} views</span>
                                )}
                              </div>
                            </div>
                          )}

                          {lead.enrichmentData.topTopics &&
                            lead.enrichmentData.topTopics.length > 0 && (
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                                <span className="text-muted-foreground text-xs font-medium whitespace-nowrap sm:text-sm">
                                  Topics:
                                </span>
                                <div className="flex flex-wrap gap-1 sm:gap-1.5">
                                  {lead.enrichmentData.topTopics.slice(0, 5).map((topic) => (
                                    <Badge
                                      key={topic}
                                      variant="outline"
                                      className="px-2 py-0.5 text-xs"
                                    >
                                      {topic}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                          {lead.enrichmentData.conversationStarters &&
                            lead.enrichmentData.conversationStarters.length > 0 && (
                              <div>
                                <span className="text-muted-foreground mb-2 block text-xs font-medium sm:text-sm">
                                  Conversation Starters
                                </span>
                                <div className="space-y-2">
                                  {lead.enrichmentData.conversationStarters
                                    .slice(0, 2)
                                    .map((starter, index) => (
                                      <div
                                        key={index}
                                        className="bg-muted/20 border-muted/50 text-muted-foreground rounded-lg border p-2 text-xs leading-relaxed sm:p-2.5 sm:text-sm"
                                      >
                                        {starter}
                                      </div>
                                    ))}
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
