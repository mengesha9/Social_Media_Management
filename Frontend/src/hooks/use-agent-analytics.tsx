"use client"
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react"
import { db } from "@/lib/firebase/firebase"
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  Timestamp,
  updateDoc,
  query,
  orderBy,
  limit,
  startAfter,
} from "firebase/firestore"
import { useAuth } from "@/context/auth-provider"
import { useToast } from "./use-toast"
import { useUpdateAgentStatus } from "@/features/agents/api/create-agent"

interface AgentAnalyticsData {
  id: string
  bio: string
  name: string
  clients: string[]
  postingRateMin: string
  postingRateMax: string
  isRunning: boolean
}

interface AgentActivityFiltersType {
  actionType: string[]
}

interface AgentAnalyticsContextType {
  data: AgentAnalyticsData | null
  error: string | null
  approveTweet: (tweetId: string) => Promise<void>
  rejectTweet: (tweetId: string) => Promise<void>
  actions: any[]
  loadMoreActions: () => Promise<void>
  hasMoreActions: boolean
  isLoadingMore: boolean
  filters: AgentActivityFiltersType
  setFilters: (filters: AgentActivityFiltersType) => void
  startAgent: () => Promise<void>
  stopAgent: () => Promise<void>
}

const AgentAnalyticsContext = createContext<
  AgentAnalyticsContextType | undefined
>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
}

const BASE_URL = "http://localhost:8080"

export function AgentAnalyticsProvider({
  children,
  id,
}: AgentAnalyticsProviderProps) {
  const { user } = useAuth()
  const [agentData, setAgentData] = useState<any | null>(null)
  const [actions, setActions] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const [lastDoc, setLastDoc] = useState<any>(null)
  const [hasMoreActions, setHasMoreActions] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [filters, setFilters] = useState<AgentActivityFiltersType>({
    actionType: ["like", "reply", "post", "retweet"], // Default to showing all
  })

  const { mutate: updateAgentStatus } = useUpdateAgentStatus()

  useEffect(() => {
    if (!user?.uid) return

    // Create references to the agent document and pendingTweets collection
    const agentDocRef = doc(db, "agent", user.uid, "agents", id)
    const actionsCollectionRef = collection(agentDocRef, "actions")

    // Initial query for first 25 items
    const initialQuery = query(
      actionsCollectionRef,
      orderBy("createdAt", "desc"),
      limit(25)
    )

    // Subscribe to agent document changes
    const unsubscribeAgent = onSnapshot(
      agentDocRef,
      (docSnapshot) => {
        if (docSnapshot.exists()) {
          const agentDocData = docSnapshot.data()
          console.log(agentDocData)
          setAgentData((prevData: any) => ({
            ...prevData,
            ...agentDocData,
          }))
        } else {
          setError("Agent not found")
        }
      },
      (error) => {
        setError(error.message)
      }
    )

    const unsubscribeActions = onSnapshot(
      initialQuery,
      (querySnapshot) => {
        const actions = querySnapshot.docs
          .map((doc) => ({
            id: doc.id,
            ...doc.data() as any,
          }))
          .filter((action: any) => {
            // Only filter pending replies/posts that are >24h old
            if (action.type !== "reply" && action.type !== "post") {
              return true // Keep non-reply/post actions (likes, retweets etc)
            }
  
            if (action.status !== "pending") {
              return true // Keep non-pending actions
            }
  
            const createdAt = action.createdAt?.toDate()
            if (!createdAt) return false
            
            const hoursSinceCreated = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60)
            return hoursSinceCreated <= 24 // Filter out pending replies/posts >24h old
          })
        
        setActions(actions)
        setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1])
        setHasMoreActions(querySnapshot.docs.length === 25)
      },
      (error) => {
        setError(error.message)
      }
    )

    // Cleanup subscriptions on unmount
    return () => {
      unsubscribeAgent()
      unsubscribeActions()
    }
  }, [id, user?.uid])

  const approveTweet = async (tweetId: string) => {
    const res = await fetch(`${BASE_URL}/tweets/pending/${tweetId}/approve`, {
      method: "POST",
      headers: {
        "X-User-ID": user?.uid || "",
        "X-Agent-ID": id,
      },
    })

    if (!res.ok) {
      toast({
        title: "Error approving tweet",
        description: "Internal server error",
        variant: "destructive",
      })

      return
    }
  }

  const rejectTweet = async (tweetId: string) => {
    // delete the tweet from the database, later we will add an endpoint
    // to delete the tweet from the database
    if (!user?.uid) return
    const agentDocRef = doc(db, "agent", user.uid, "agents", id)
    const actionsCollectionRef = collection(agentDocRef, "actions")
    const actionDocRef = doc(actionsCollectionRef, tweetId)
    await deleteDoc(actionDocRef)
  }

  const loadMoreActions = async () => {
    if (!user?.uid || !lastDoc || !hasMoreActions || isLoadingMore) return

    setIsLoadingMore(true)
    // wait 2 seconds  
    await new Promise((resolve) => setTimeout(resolve, 2000))

    
    try {
      const agentDocRef = doc(db, "agent", user.uid, "agents", id)
      const actionsCollectionRef = collection(agentDocRef, "actions")
      
      const nextQuery = query(
        actionsCollectionRef,
        orderBy("createdAt", "desc"),
        startAfter(lastDoc),
        limit(25)
      )

      const querySnapshot = await getDocs(nextQuery)
      const newActions = querySnapshot.docs
        .map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
        .filter((action: any) => {
          // Only filter pending replies/posts that are >24h old
          if (action.type !== "reply" && action.type !== "post") {
            return true // Keep non-reply/post actions (likes, retweets etc)
          }

          if (action.status !== "pending") {
            return true // Keep non-pending actions
          }

          const createdAt = action.createdAt?.toDate()
          if (!createdAt) return false
          
          const hoursSinceCreated = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60)
          return hoursSinceCreated <= 24 // Filter out pending replies/posts >24h old
        })

      setActions(prev => [...prev, ...newActions])
      setLastDoc(querySnapshot.docs[querySnapshot.docs.length - 1])
      setHasMoreActions(querySnapshot.docs.length === 25)
    } catch (error) {
      console.error("Error loading more actions:", error)
    } finally {
      setIsLoadingMore(false)
    }
  }
  
  const startAgent = async () => {
    if (!agentData) return

    // Map platform from 'x' to 'twitter' if needed
    const platforms = agentData.Character.Data.Clients.map((p: string) =>
      p.toLowerCase() === "x" ? "twitter" : p
    )

    const agentConfig = {
      buildStep: agentData.Character.BuildStep,
      authData: {
        isComplete: agentData.Character.AuthData.IsComplete,
        data: {
          email: agentData.Character.AuthData.Data.email,
          password: agentData.Character.AuthData.Data.password,
          username: agentData.Character.AuthData.Data.username,
        },
      },
      backgroundData: {
        isComplete: agentData.Character.BackgroundData.IsComplete,
        data: {
          linkedIn: agentData.Character.Data.LinkedIn,
          website: agentData.Character.Data.Website,
        },
      },
      profileData: {
        isComplete: agentData.Character.ProfileData.IsComplete,
        data: {
          name: agentData.Character.Data.Name,
          bio: agentData.Character.Data.Bio,
          lore: agentData.Character.Data.Lore,
          system: agentData.Character.Data.System,
          postExamples: agentData.Character.Data.PostExamples,
        },
      },
      voiceData: {
        isComplete: agentData.Character.VoiceData.IsComplete,
        data: {
          adjectives: agentData.Character.Data.Adjectives,
          knowledge: agentData.Character.Data.Knowledge,
          topics: agentData.Character.Data.Topics,
          style: agentData.Character.Data.Style.All,
          template: agentData.Character.VoiceData.Data.template,
          terms: agentData.Character.VoiceData.Data.terms,
        },
      },
      advanceData: {
        isComplete: agentData.Character.AdvanceData.IsComplete,
        data: {
          model: agentData.Character.Data.Settings.Model,
          postRange: {
            min: parseInt(agentData.Character.Data.Settings.POST_INTERVAL_MIN),
            max: parseInt(agentData.Character.Data.Settings.POST_INTERVAL_MAX),
          },
          suggestedReplies: agentData.Character.AdvanceData.Data.suggestedReplies,
        },
      },
      data: {
        name: agentData.Character.Data.Name,
        clients: platforms,
        plugins: agentData.Character.Data.Plugins,
        topics: agentData.Character.Data.Topics,
        system: agentData.Character.Data.System,
        adjectives: agentData.Character.Data.Adjectives,
        style: agentData.Character.Data.Style,
        modelProvider: agentData.Character.Data.ModelProvider,
        settings: {
          model: agentData.Character.Data.Settings.Model,
          TWITTER_USERNAME: agentData.Character.Data.Settings.TWITTER_USERNAME,
          TWITTER_PASSWORD: agentData.Character.Data.Settings.TWITTER_PASSWORD,
          TWITTER_EMAIL: agentData.Character.Data.Settings.TWITTER_EMAIL,
          POST_INTERVAL_MIN: agentData.Character.Data.Settings.POST_INTERVAL_MIN,
          POST_INTERVAL_MAX: agentData.Character.Data.Settings.POST_INTERVAL_MAX,
        },
        bio: agentData.Character.Data.Bio,
        lore: agentData.Character.Data.Lore,
        knowledge: agentData.Character.Data.Knowledge,
        messageExamples: agentData.Character.Data.MessageExamples,
        postExamples: agentData.Character.Data.PostExamples,
        linkedIn: agentData.Character.Data.LinkedIn,
        website: agentData.Character.Data.Website,
      },
      mode: agentData.Character.Mode,
    }

    updateAgentStatus(
      {
        id: id,
        agentId: agentData.AgentID,
        runningState: "running",
        agentConfig,
      },
      {
        onSuccess: () => {
          toast({
            title: "Agent started",
            description: "The agent has been started successfully.",
          })
        },
        onError: (error) => {
          toast({
            title: "Error starting agent",
            description: error.message,
            variant: "destructive",
          })
        },
      }
    )
  }

  const stopAgent = async () => {
    const response = await fetch(
      `http://agents.localhost.com:8080/user/agent/${id}/stop`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-ID": user?.uid || "",
        },
      }
    )

    if (!response.ok) {
      toast({
        title: "Error stopping agent",
        description: "Internal server error",
        variant: "destructive",
      })
    }

    if (!response.ok) {
      throw new Error(`Failed to stop agent: ${response.statusText}`)
    }
  }

  const filteredActions = actions.filter((action) => 
    filters.actionType.includes(action.type)
  )
  

  return (
    <AgentAnalyticsContext.Provider
      value={{ 
        data: agentData, 
        actions: filteredActions,
        error, 
        approveTweet, 
        rejectTweet,
        loadMoreActions,
        hasMoreActions,
        isLoadingMore,
        filters,
        setFilters,
        startAgent,
        stopAgent
      }}
    >
      {children}

    </AgentAnalyticsContext.Provider>
  )
}

export function useAgentAnalytics() {
  const context = useContext(AgentAnalyticsContext)
  if (context === undefined) {
    throw new Error(
      "useAgentAnalytics must be used within an AgentAnalyticsProvider"
    )
  }
  return context
}
