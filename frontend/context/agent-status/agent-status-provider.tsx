"use client"
import { AGENT_API_START_URL, AGENT_API_STOP_URL } from "@/constants/api"
import { toast } from "@/utils/toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import React, { createContext, useContext, useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"
import { AlertDialog } from "@/components/ui/alert-dialog"
import TwoFactorAlert from "./two-factor-alert"
import { trackAgentStarted, trackAgentStopped, trackError } from "@/lib/posthog-events"

export type AgentStatus = {
  id: string
  status: "running" | "starting" | "stopped"
  lastActivity: Date | null
  statusReason: string | null
}

interface AgentStatusContextType {
  agentStatus: AgentStatus[] | null
  handleStartAgent: (agentId: string) => Promise<void>
  handleStopAgent: (agentId: string) => Promise<void>
}

const AgentStatusContext = createContext<AgentStatusContextType>({
  agentStatus: null,
  handleStartAgent: async (_agentId: string) => {},
  handleStopAgent: async (_agentId: string) => {},
})

interface AgentStatusProviderProps {
  children: React.ReactNode
}

export function AgentStatusProvider({ children }: AgentStatusProviderProps) {
  const [agentStatus, setAgentStatus] = useState<AgentStatus[] | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const counterRef = useRef<number>(0)
  const supabase = createClient()
  const userIdRef = useRef<string | null>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const oauthChannelRef = useRef<RealtimeChannel | null>(null)
  const [twoFactorOpen, setTwoFactorOpen] = useState<boolean>(false)
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null)
  const enforcementInProgressRef = useRef<boolean>(false)
  const lastEnforcementRef = useRef<number>(0)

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
      const res = await fetch(`/api/status?userId=${userIdRef.current}`, {
        signal: abortControllerRef.current.signal,
      })
      if (!res.ok) {
        throw new Error(await res.text())
      }
      const { status, error } = (await res.json()) as {
        status: AgentStatus[]
        error: string | null
      }
      if (error) {
        throw new Error("Failed to fetch agent status")
      }

      setAgentStatus(status)
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        // Ignore abort errors
        return
      }
      counterRef.current++
      if (counterRef.current % 4 === 0) {
        toast({
          title: "Error fetching agent status",
          description: "Please try again later",
          variant: "destructive",
        })
      }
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

  // Check and enforce agent limits when dashboard loads
  const enforceAgentLimits = async () => {
    // Prevent concurrent enforcement calls (race condition protection)
    if (enforcementInProgressRef.current) {
      console.log("Enforcement already in progress, skipping")
      return
    }
    
    // Debounce enforcement calls - don't run more than once per 10 seconds
    const now = Date.now()
    const timeSinceLastEnforcement = now - lastEnforcementRef.current
    if (timeSinceLastEnforcement < 10000) {
      console.log(`Skipping enforcement, last run was ${timeSinceLastEnforcement}ms ago`)
      return
    }
    
    enforcementInProgressRef.current = true
    lastEnforcementRef.current = now
    
    try {
      const response = await fetch("/api/agents/enforce-limits", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        console.error("Failed to enforce agent limits")
        return
      }

      const result = await response.json()
      
      if (result.enforced) {
        // Agents were stopped due to plan restrictions
        toast({
          title: "Agents Stopped",
          description: result.message,
          variant: "destructive",
        })
        
        // Refresh agent status immediately to reflect the changes
        await fetchAgentStatus()
      }
    } catch (error) {
      console.error("Error enforcing agent limits:", error)
    } finally {
      enforcementInProgressRef.current = false
    }
  }

  // get agent status every 5 seconds for more responsive updates
  useEffect(() => {
    setUserRef().then(() => {
      // First enforce limits, then fetch status
      enforceAgentLimits().then(() => {
        fetchAgentStatus()
      })
      
      // Subscribe to OAuth failures for this user
      if (userIdRef.current) {
        const oauthChannel = supabase
          .channel(`oauth-failure-${userIdRef.current}`)
          .on('broadcast', { event: 'oauth_failure' }, onChannelMessage)
          .subscribe()
        
        // Store references for cleanup
        oauthChannelRef.current = oauthChannel
      }
    })
    
    // Check status every 5 seconds
    timerRef.current = setInterval(() => {
      fetchAgentStatus()
    }, 5000)
    
    // Enforce limits periodically (every 30 seconds) to catch any edge cases
    const enforcementInterval = setInterval(() => {
      enforceAgentLimits()
    }, 30000)
    
    return () => {
      clearInterval(timerRef.current!)
      clearInterval(enforcementInterval)
      abortControllerRef.current?.abort()
      // Cleanup OAuth channel
      if (oauthChannelRef.current) {
        oauthChannelRef.current.unsubscribe()
      }
    }
  }, [])

  const onChannelMessage = (payload: { event: string; payload: { message?: string; agentId?: string; needsReauth?: boolean; error?: string; status?: string } }) => {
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
    if (payload.event === "oauth_failure" && payload.payload.agentId && payload.payload.needsReauth) {
      const { agentId, error } = payload.payload
      
      // Immediately update agent status
      setAgentStatus(prev => 
        prev?.map(agent => 
          agent.id === agentId 
            ? { 
                ...agent, 
                status: "stopped" as const, 
                statusReason: "OAuth re-authentication required: " + (error || "Token expired")
              }
            : agent
        ) || []
      )
      
      // Show immediate toast notification
      toast({
        title: "Re-authentication Required",
        description: "Your X account needs to be reconnected. Click the agent to re-authenticate.",
        variant: "destructive",
        duration: 10000
      })
    }

  }

  const handleStartAgent = async (agentId: string) => {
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
              const res = await fetchWithAuthClient(AGENT_API_START_URL(agentId), {
                method: "POST",
              })
              if (res.status !== 200) {
                setStatus(agentId, "stopped")
                
                // Try to parse error message from response
                let errorMessage = "Please try again later"
                try {
                  const errorData = await res.json()
                  if (errorData.message) {
                    errorMessage = errorData.message
                  } else if (errorData.error) {
                    errorMessage = errorData.error
                  }
                } catch (e) {
                  // Use default error message if parsing fails
                }
                
                toast({
                  title: "Cannot start agent",
                  description: errorMessage,
                  variant: "destructive",
                })
                channelRef.current?.unsubscribe()
                channelRef.current = null
                return
              }
              // Update to running status - let server-provided lastActivity be used
              setAgentStatus((prev) => {
                const prevCopy = [...(prev ?? [])]
                const agentIndex = prevCopy.findIndex((agent) => agent.id === agentId)
                if (agentIndex !== -1) {
                  prevCopy[agentIndex] = {
                    ...prevCopy[agentIndex],
                    status: "running"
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
              trackAgentStarted(agentId, 'Agent')
              channelRef.current?.unsubscribe()
              channelRef.current = null
            } catch (apiError) {
              setStatus(agentId, "stopped")
              
              let errorMessage = "Please try again later"
              if (apiError instanceof Error) {
                errorMessage = apiError.message
              }
              
              // Track agent start failure
              trackError('agent_start_failed', errorMessage, {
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
      
      const res = await fetchWithAuthClient(AGENT_API_STOP_URL(agentId), {
        method: "POST",
      })

      if (res.status !== 200) {
        throw new Error(await res.text())
      }
      
      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })
      // Track successful agent stop
      trackAgentStopped(agentId, 'Agent', 'user_requested')
      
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
      }}
    >
      <AlertDialog open={twoFactorOpen} onOpenChange={setTwoFactorOpen}>
        <TwoFactorAlert channelRef={channelRef} twoFactorError={twoFactorError} />
      </AlertDialog>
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
