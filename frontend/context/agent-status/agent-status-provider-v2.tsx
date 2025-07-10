"use client"
import { AGENT_API_START_URL, AGENT_API_STOP_URL } from "@/constants/api"
import { toast } from "@/utils/toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { createClient } from "@/lib/supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

export type AgentStatus = {
  id: string
  status: "running" | "starting" | "stopped"
  lastActivity: Date | null
}

interface AgentStatusContextType {
  agentStatus: AgentStatus[] | null
  handleStartAgent: (agentId: string) => Promise<void>
  handleStopAgent: (agentId: string) => Promise<void>
}

const AgentStatusContext = createContext<AgentStatusContextType>({
  agentStatus: null,
  handleStartAgent: async (agentId: string) => {},
  handleStopAgent: async (agentId: string) => {},
})

interface AgentStatusProviderProps {
  children: React.ReactNode
}

interface TwoFactorContentProps {
  channelRef: React.RefObject<RealtimeChannel | null>
  shouldClearInput: boolean
  onInputCleared: () => void
}

const TwoFactorContent = ({
  channelRef,
  shouldClearInput,
  onInputCleared,
}: TwoFactorContentProps) => {
  const [error, setError] = useState<string | null>(null)
  const twoFactorCodeRef = useRef<HTMLInputElement>(null)

  // Clear input when shouldClearInput becomes true
  useEffect(() => {
    if (shouldClearInput && twoFactorCodeRef.current) {
      twoFactorCodeRef.current.value = ""
      setError(null) // Clear any error as well
      onInputCleared() // Notify parent that input has been cleared
    }
  }, [shouldClearInput, onInputCleared])

  const handleSubmit = async () => {
    if (!twoFactorCodeRef.current) return
    if (!channelRef.current) return
    const code = twoFactorCodeRef.current.value
    if (code.replace(" ", "").trim() === "") {
      setError("Please enter a valid 2FA code")
      return
    }
    setError(null)
    channelRef.current.send({
      type: "broadcast",
      event: "client",
      payload: { message: code },
    })
    // Clear the input after submitting
    twoFactorCodeRef.current.value = ""
  }

  const handleCancelStart = () => {
    if (!channelRef.current) return
    channelRef.current.send({
      type: "broadcast",
      event: "client",
      payload: { message: "cancel-start" },
    })
  }

  // Handle Enter key press to submit
  const handleKeyPress = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      handleSubmit()
    }
  }

  if (!channelRef.current) return null

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>2FA Needed</AlertDialogTitle>
      </AlertDialogHeader>
      <AlertDialogDescription>
        Please enter your 2FA code to start the agent.
      </AlertDialogDescription>
      <Input
        ref={twoFactorCodeRef}
        placeholder="Enter 2FA code"
        onKeyPress={handleKeyPress}
        autoFocus
      />
      {error && <p className="text-destructive">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel asChild>
          <Button variant="ghost" onClick={handleCancelStart}>
            Cancel
          </Button>
        </AlertDialogCancel>
        <Button onClick={handleSubmit}>Submit</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

export function AgentStatusProvider({ children }: AgentStatusProviderProps) {
  const [agentStatus, setAgentStatus] = useState<AgentStatus[] | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const counterRef = useRef<number>(0)
  const supabase = createClient()
  const userIdRef = useRef<string | null>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [twoFactorOpen, setTwoFactorOpen] = useState<boolean>(false)
  const [shouldClearInput, setShouldClearInput] = useState<boolean>(false)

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

  // get agent status every 15 seconds
  useEffect(() => {
    setUserRef().then(() => {
      fetchAgentStatus()
    })
    timerRef.current = setInterval(() => {
      fetchAgentStatus()
    }, 15000)
    return () => {
      clearInterval(timerRef.current!)
      abortControllerRef.current?.abort()
    }
  }, [])

  const onChannelMessage = (payload: {
    event: string
    payload: { message?: string }
  }) => {
    if (payload.event !== "sigma" || !payload.payload.message) {
      return
    }
    if (payload.payload.message === "2fa-needed") {
      setTwoFactorOpen(true)
    }

    if (payload.payload.message === "2fa-wrong") {
      toast({
        title: "Invalid 2FA code",
        description: "Please try again",
        variant: "destructive",
      })
      setShouldClearInput(true) // Trigger input clearing
    }
    if (payload.payload.message === "2fa-success") {
      setTwoFactorOpen(false)
    }
    if (payload.payload.message === "cancel-start") {
      setTwoFactorOpen(false)
      toast({
        title: "Agent start cancelled",
        description: "You have cancelled the agent start process.",
      })
    }
  }

  const handleInputCleared = () => {
    setShouldClearInput(false) // Reset the clear flag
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
      setStatus(agentId, "starting")
      // supabase bs
      channelRef.current = supabase
        .channel(`2fa-${agentId}`)
        .on("broadcast", { event: "sigma" }, onChannelMessage)
        .subscribe(async (status) => {
          if (status !== "SUBSCRIBED") {
            throw new Error("Failed to subscribe to 2fa channel")
          }
          const res = await fetchWithAuthClient(AGENT_API_START_URL(agentId), {
            method: "POST",
          })
          if (res.status !== 200) {
            throw new Error(await res.text())
          }
          setStatus(agentId, "running")
          toast({
            title: "Agent started",
            description: "Agent started successfully",
          })
        })
    } catch (error) {
      setStatus(agentId, "stopped")
      toast({
        title: "Error starting agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      channelRef.current?.unsubscribe()
      channelRef.current = null
    }
  }

  const setStatus = (
    agentId: string,
    status: "running" | "starting" | "stopped"
  ) => {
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
      setStatus(agentId, "stopped")
    } catch (error) {
      console.error("[handleStopAgent] Error stopping agent", error)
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
        <TwoFactorContent
          channelRef={channelRef}
          shouldClearInput={shouldClearInput}
          onInputCleared={handleInputCleared}
        />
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
