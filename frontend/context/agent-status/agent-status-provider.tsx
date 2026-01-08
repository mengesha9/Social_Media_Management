"use client"
import { AlertDialog } from "@/components/ui/alert-dialog"
import { trackAgentStarted, trackAgentStopped, trackError } from "@/lib/posthog-events"
import { createClient } from "@/lib/supabase/client"
import { trpc } from "@/lib/trpc/client"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { RealtimeChannel } from "@supabase/supabase-js"
import React, {
  createContext,
  Dispatch,
  SetStateAction,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import ConcurrencyLimitDialog from "./concurrency-limit-dialog"
import TwoFactorAlert from "./two-factor-alert"

export type AgentStatus = {
  id: string
  client: "twitter" | "linkedin" | "reddit"
  type: "engagement_only" | "full_access" | "agency"
  status: "running" | "starting" | "stopped"
  lastActivity: Date | null
  statusReason: string | null
}

interface AgentStatusContextType {
  agentStatus: AgentStatus[] | null
  handleStartAgent: (
    agentId: string,
    proxyLocation?: {
      country: string
      state?: string
      city?: string
      zip?: string
    },
  ) => Promise<void>
  handleStopAgent: (agentId: string) => Promise<void>
  concurrencyLimitDialogOpen: boolean
  setConcurrencyLimitDialogOpen: (open: boolean) => void
  user: UserInfo<{ withAgencyRole: true; withMetadata: true }>
  setUser: Dispatch<SetStateAction<UserInfo<{ withAgencyRole: true; withMetadata: true }>>>
}

const AgentStatusContext = createContext<AgentStatusContextType>({
  agentStatus: null,
  handleStartAgent: async (
    _agentId: string,
    _proxyLocation?: {
      country: string
      state?: string
      city?: string
      zip?: string
    },
  ) => {},
  handleStopAgent: async (_agentId: string) => {},
  concurrencyLimitDialogOpen: false,
  setConcurrencyLimitDialogOpen: () => {},
  user: {} as UserInfo<{ withAgencyRole: true; withMetadata: true }>,
  setUser: () => {},
})

interface AgentStatusProviderProps {
  userInfo: UserInfo<{ withAgencyRole: true; withMetadata: true }>
  children: React.ReactNode
}

const getPlatformDisplayName = (client: "twitter" | "linkedin" | "reddit" | undefined) => {
  if (client === "linkedin") return "LinkedIn"
  if (client === "reddit") return "Reddit"
  return "X"
}

export function AgentStatusProvider({ userInfo, children }: AgentStatusProviderProps) {
  const [agentStatus, setAgentStatus] = useState<AgentStatus[] | null>(null)
  const agentStatusRef = useRef<AgentStatus[] | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const supabase = createClient()
  const userIdRef = useRef<string | null>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const oauthChannelRef = useRef<RealtimeChannel | null>(null)
  const agentStatusChannelRef = useRef<RealtimeChannel | null>(null)
  const [twoFactorOpen, setTwoFactorOpen] = useState<boolean>(false)
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null)
  const [concurrencyLimitDialogOpen, setConcurrencyLimitDialogOpen] = useState<boolean>(false)
  const [user, setUser] = useState<UserInfo<{ withAgencyRole: true; withMetadata: true }>>(userInfo)

  // Keep ref in sync with state for use in callbacks
  useEffect(() => {
    agentStatusRef.current = agentStatus
  }, [agentStatus])

  const fetchAgentStatus = async () => {
    if (!userIdRef.current) {
      await setUserRef()
      // wait 1 second
      await new Promise((resolve) => setTimeout(resolve, 1000))
      if (!userIdRef.current) {
        return
      }
    }
    abortControllerRef.current = new AbortController()
    try {
      const status = await trpc.sigma.getAgentStatus.query({})

      setAgentStatus(
        status.map((agent) => ({
          id: agent.id,
          type: agent.type,
          client: agent.client,
          status: agent.status,
          lastActivity: agent.lastActivity ? new Date(agent.lastActivity) : null,
          statusReason: agent.statusReason,
        })),
      )
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        // Ignore abort errors
        return
      }
      console.error("[AgentStatus] Error fetching agent status:", error)
      toast({
        title: "Error fetching agent status",
        description: "Please try again later",
        variant: "destructive",
      })
    }
  }

  const setUserRef = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return
    }
    userIdRef.current = user.id
  }

  // Setup realtime subscriptions for agent status updates
  useEffect(() => {
    console.log("[AgentStatus] Setting up realtime subscriptions...")

    setUserRef().then(() => {
      // Initial fetch to populate state
      fetchAgentStatus()

      if (userIdRef.current) {
        console.log("[AgentStatus] User ID:", userIdRef.current)

        // Subscribe to OAuth failures for this user
        const oauthChannel = supabase
          .channel(`oauth-failure-${userIdRef.current}`)
          .on("broadcast", { event: "oauth_failure" }, onChannelMessage)
          .subscribe()

        // Subscribe to realtime agent status changes
        console.log(
          "[AgentStatus] Subscribing to agents table with filter:",
          `user_id=eq.${userIdRef.current}`,
        )

        const agentStatusChannel = supabase
          .channel("agent-status-changes")
          .on(
            "postgres_changes",
            {
              event: "*", // Listen to INSERT, UPDATE, DELETE
              schema: "agents",
              table: "agents",
              filter: `user_id=eq.${userIdRef.current}`,
            },
            (payload) => {
              console.log("[AgentStatus] ✅ Realtime update received:", payload)

              if (payload.eventType === "UPDATE" || payload.eventType === "INSERT") {
                const newAgent = payload.new as {
                  id: string
                  client: "twitter" | "linkedin" | "reddit"
                  type: "engagement_only" | "full_access" | "agency"
                  status: "running" | "starting" | "stopped"
                  last_activity: string | null
                  status_reason: string | null
                }

                setAgentStatus((prev) => {
                  if (!prev) return prev

                  const existingIndex = prev.findIndex((agent) => agent.id === newAgent.id)

                  if (existingIndex !== -1) {
                    // Update existing agent
                    const updated = [...prev]
                    updated[existingIndex] = {
                      id: newAgent.id,
                      client: newAgent.client,
                      type: newAgent.type,
                      status: newAgent.status,
                      lastActivity: newAgent.last_activity
                        ? new Date(newAgent.last_activity)
                        : null,
                      statusReason: newAgent.status_reason,
                    }
                    return updated
                  } else {
                    // Add new agent
                    return [
                      ...prev,
                      {
                        id: newAgent.id,
                        client: newAgent.client,
                        type: newAgent.type,
                        status: newAgent.status,
                        lastActivity: newAgent.last_activity
                          ? new Date(newAgent.last_activity)
                          : null,
                        statusReason: newAgent.status_reason,
                      },
                    ]
                  }
                })
              } else if (payload.eventType === "DELETE") {
                const oldAgent = payload.old as { id: string }
                setAgentStatus((prev) => prev?.filter((agent) => agent.id !== oldAgent.id) || null)
              }
            },
          )
          .subscribe((status, err) => {
            if (err) {
              console.error("[AgentStatus] ❌ Subscription error:", err)
            } else {
              console.log("[AgentStatus] Subscription status:", status)
            }

            if (status === "SUBSCRIBED") {
              console.log("[AgentStatus] ✅ Successfully subscribed to agent status changes!")
            } else if (status === "CHANNEL_ERROR") {
              console.error(
                "[AgentStatus] ❌ Channel error - check RLS policies and table publication",
              )
            } else if (status === "TIMED_OUT") {
              console.error("[AgentStatus] ❌ Subscription timed out")
            } else if (status === "CLOSED") {
              console.warn("[AgentStatus] ⚠️ Subscription closed")
            }
          })

        // Store references for cleanup
        oauthChannelRef.current = oauthChannel
        agentStatusChannelRef.current = agentStatusChannel
      }
    })

    return () => {
      abortControllerRef.current?.abort()
      // Cleanup channels
      if (oauthChannelRef.current) {
        oauthChannelRef.current.unsubscribe()
      }
      if (agentStatusChannelRef.current) {
        agentStatusChannelRef.current.unsubscribe()
      }
    }
  }, [])

  const onChannelMessage = (payload: {
    event: string
    payload: {
      message?: string
      agentId?: string
      needsReauth?: boolean
      error?: string
      status?: string
    }
  }) => {
    // Handle 2FA messages
    if (payload.event === "sigma" && payload.payload.message) {
      if (payload.payload.message === "2fa-needed") {
        setTwoFactorOpen(true)
      }

      if (payload.payload.message === "2fa-wrong") {
        setTwoFactorError("That code was incorrect. Please try again.")
      }
      if (payload.payload.message === "2fa-success") {
        setTwoFactorOpen(false)
        setTwoFactorError(null)
      }
      if (payload.payload.message === "cancel-start") {
        setTwoFactorOpen(false)
      }
      return
    }

    // Handle OAuth failures
    if (
      payload.event === "oauth_failure" &&
      payload.payload.agentId &&
      payload.payload.needsReauth
    ) {
      const { agentId, error } = payload.payload

      // Get the agent's platform name for the toast
      const agent = agentStatusRef.current?.find((a) => a.id === agentId)
      const platformName = getPlatformDisplayName(agent?.client)

      // Immediately update agent status
      setAgentStatus(
        (prev) =>
          prev?.map((a) =>
            a.id === agentId
              ? {
                  ...a,
                  status: "stopped" as const,
                  statusReason: "OAuth re-authentication required: " + (error || "Token expired"),
                }
              : a,
          ) || [],
      )

      // Show immediate toast notification
      toast({
        title: "Re-authentication Required",
        description: `Your ${platformName} account needs to be reconnected. Click the agent to re-authenticate.`,
        variant: "destructive",
        duration: 10000,
      })
    }
  }

  const handleStartAgent = async (
    agentId: string,
    proxyLocation?: {
      country: string
      state?: string
      city?: string
      zip?: string
    },
  ) => {
    if (!agentStatus) return
    if (channelRef.current) {
      toast({
        title: "Agent already starting",
        description: "You can only start one agent at a time",
      })
      return
    }

    try {
      // Optimistic update - immediately show as starting
      setStatus(agentId, "starting")

      // Set up the 2FA channel first
      channelRef.current = supabase
        .channel(`2fa-${agentId}`)
        .on("broadcast", { event: "sigma" }, onChannelMessage)
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            // Only make the API call once when successfully subscribed
            try {
              await trpc.sigma.startAgent.mutate({
                id: agentId,
                proxyLocation: proxyLocation
                  ? {
                      country: proxyLocation.country,
                      state: proxyLocation.state,
                      city: proxyLocation.city,
                      zip: proxyLocation.zip,
                    }
                  : undefined,
              })

              // Update to running status - let server-provided lastActivity be used
              setAgentStatus((prev) => {
                const prevCopy = [...(prev ?? [])]
                const agentIndex = prevCopy.findIndex((agent) => agent.id === agentId)
                if (agentIndex !== -1) {
                  prevCopy[agentIndex] = {
                    ...prevCopy[agentIndex],
                    status: "running",
                    // Don't override lastActivity - it should come from server data
                  }
                }
                return prevCopy
              })

              toast({
                title: "Agent started",
                description: "Agent started successfully",
              })
              // Track successful agent start
              trackAgentStarted(agentId, "Agent")
              channelRef.current?.unsubscribe()
              channelRef.current = null
            } catch (apiError) {
              setStatus(agentId, "stopped")

              let errorMessage = "Please try again later"
              if (apiError instanceof Error) {
                errorMessage = apiError.message
              }

              // Track agent start failure
              trackError("agent_start_failed", errorMessage, {
                agent_id: agentId,
              })

              toast({
                title: "Error starting agent",
                description: errorMessage,
                variant: "destructive",
              })
              channelRef.current?.unsubscribe()
              channelRef.current = null
            }
          }
        })
    } catch (error) {
      setStatus(agentId, "stopped")
      toast({
        title: "Error starting agent",
        description: "Please try again later",
        variant: "destructive",
      })
      channelRef.current?.unsubscribe()
      channelRef.current = null
    }
  }

  const setStatus = (agentId: string, status: "running" | "starting" | "stopped") => {
    setAgentStatus((prev) => {
      const prevCopy = [...(prev ?? [])]
      const agentIndex = prevCopy.findIndex((agent) => agent.id === agentId)
      if (agentIndex !== -1) {
        prevCopy[agentIndex] = {
          ...prevCopy[agentIndex],
          status,
        }
      }
      return prevCopy
    })
  }

  const handleStopAgent = async (agentId: string) => {
    if (!agentStatus) return
    try {
      // Optimistic update - immediately show as starting (stopping state)
      setStatus(agentId, "starting")

      await trpc.sigma.stopAgent.mutate({ id: agentId })

      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })
      // Track successful agent stop
      trackAgentStopped(agentId, "Agent", "user_requested")

      // Immediately update to stopped for instant feedback
      setStatus(agentId, "stopped")
    } catch (error) {
      // Revert to running state on error
      setStatus(agentId, "running")
      toast({
        title: "Error stopping agent",
        description: "Please try again later",
        variant: "destructive",
      })
    }
  }

  return (
    <AgentStatusContext.Provider
      value={{
        agentStatus,
        handleStartAgent,
        handleStopAgent,
        concurrencyLimitDialogOpen,
        setConcurrencyLimitDialogOpen,
        user,
        setUser,
      }}
    >
      <AlertDialog open={twoFactorOpen} onOpenChange={setTwoFactorOpen}>
        <TwoFactorAlert channelRef={channelRef} twoFactorError={twoFactorError} />
      </AlertDialog>
      <ConcurrencyLimitDialog
        open={concurrencyLimitDialogOpen}
        onOpenChange={setConcurrencyLimitDialogOpen}
      />
      {children}
    </AgentStatusContext.Provider>
  )
}

export function useAgentStatus() {
  const context = useContext(AgentStatusContext)
  if (context === undefined) {
    throw new Error("useAgentStatus must be used within an AgentStatusProvider")
  }
  return context
}
