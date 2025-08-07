"use client"
import React, { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  ArrowLeftIcon, 
  SendIcon, 
  ExternalLinkIcon, 
  BotIcon, 
  UserIcon, 
  SparklesIcon,
  MessageCircleIcon,
  LoaderIcon,
  Menu,
  X
} from "lucide-react"
import { toast } from "@/utils/toast"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"

interface ChatMessage {
  id: string
  text: string
  sender: "user" | "agent"
  timestamp: Date
  metadata?: {
    reasoning?: string
    memoryContext?: string[]
  }
}

interface LeadData {
  id: string
  agentId: string
  twitterUserId: string
  twitterUsername: string
  characterId: string
  character: {
    id: string
    name: string
    bio: string[]
    style?: {
      all?: string[]
      chat?: string[]
    }
  }
  enrichmentData?: {
    conversationStarters?: string[]
    keyInsights?: string[]
    topTopics?: string[]
    authenticProfile?: {
      actualBio: string
      actualInterests: string[]
      communicationStyle: string[]
      conversationalTones: string[]
      keyProjects: string[]
      personalityTraits: string[]
    }
    profileSummary?: string
  }
  profileData?: {
    username: string
    bio?: string
    sampleTweet?: {
      text: string
      likes: number
      retweets: number
    }
  }
}

interface LeadChatClientProps {
  lead: LeadData
  user: any
}

export default function LeadChatClient({ lead, user }: LeadChatClientProps) {
  // Generate a unique storage key for this lead's chat history
  const chatHistoryKey = `lead-chat-${lead.id}-${user.id}`
  
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    // Load chat history from localStorage on mount
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(chatHistoryKey)
        if (saved) {
          const parsed = JSON.parse(saved)
          return parsed.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }))
        }
      } catch (error) {
        console.warn('Failed to load chat history:', error)
      }
    }
    return []
  })
  const [inputValue, setInputValue] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isChatActive, setIsChatActive] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected')
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const channelRef = useRef<any>(null)
  const supabase = createClient()
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
    
    // Save chat history to localStorage whenever messages change
    if (messages.length > 0) {
      try {
        localStorage.setItem(chatHistoryKey, JSON.stringify(messages))
      } catch (error) {
        console.warn('Failed to save chat history:', error)
      }
    }
  }, [messages, chatHistoryKey])

  const setupRealtimeChannel = useCallback(async () => {
    if (channelRef.current || !lead.characterId) return

    try {
      setConnectionStatus('connecting')
      
      const channelName = `${lead.agentId}-realtime-chat`
      const channel = supabase.channel(channelName)

      // Listen for agent messages
      channel.on("broadcast", { event: "agent_message" }, (payload) => {
        const { messageId, text, timestamp, metadata } = payload.payload
        
        const newMessage: ChatMessage = {
          id: messageId,
          text,
          sender: "agent",
          timestamp: new Date(timestamp),
          metadata,
        }
        
        setMessages(prev => [...prev, newMessage])
        setIsLoading(false)
      })

      // Listen for tool results
      channel.on("broadcast", { event: "tool_result" }, (payload) => {
        const { result } = payload.payload
        
        if (result.type === "memory_search") {
          const searchMessage: ChatMessage = {
            id: `tool-${Date.now()}`,
            text: result.summary,
            sender: "agent",
            timestamp: new Date(),
            metadata: {
              reasoning: `Found ${result.memories.length} relevant memories`,
              memoryContext: result.memories.map((m: any) => m.text)
            }
          }
          
          setMessages(prev => [...prev, searchMessage])
        }
        setIsLoading(false)
      })

      await new Promise<void>((resolve, reject) => {
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setConnectionStatus('connected')
            resolve()
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
            setConnectionStatus('disconnected')
            reject(new Error(`Channel subscription failed: ${status}`))
          }
        })
      })

      channelRef.current = channel
    } catch (error) {
      console.error("Error setting up realtime channel:", error)
      setConnectionStatus('disconnected')
      toast({
        title: "Connection Error",
        description: "Failed to establish real-time connection",
        variant: "destructive",
      })
    }
  }, [lead.agentId, lead.characterId, supabase])

  const startDirectChat = async () => {
    if (!lead.characterId) return

    try {
      setIsStarting(true)
      
      // Start the direct chat session
      const requestBody = {
        userId: user.id,
        isLead: true,
        leadId: lead.id,
      };
      
      console.log(`[LeadChatClient] Starting chat for @${lead.twitterUsername}:`, {
        agentId: lead.agentId,
        leadId: lead.id,
        requestBody
      });
      
      const response = await fetch(`/api/sigma-engine/direct/start/${lead.agentId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to start chat")
      }

      setIsChatActive(true)
      
      // Setup realtime channel after successful start
      await setupRealtimeChannel()
      
      toast({
        title: messages.length > 0 ? "Chat Resumed" : "Chat Started",
        description: messages.length > 0 
          ? `Resumed conversation with @${lead.twitterUsername}` 
          : `You're now chatting with @${lead.twitterUsername}`,
      })
      
      // Focus input for immediate typing
      setTimeout(() => inputRef.current?.focus(), 100)
      
    } catch (error) {
      console.error("Error starting direct chat:", error)
      toast({
        title: "Failed to Start Chat",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsStarting(false)
    }
  }

  const stopDirectChat = async () => {
    try {
      console.log(`[LeadChatClient] Stopping chat for agent ${lead.agentId}`)
      
      const response = await fetch(`/api/sigma-engine/direct/stop/${lead.agentId}`, {
        method: "POST",
      })
      
      // Always proceed with cleanup, even if the response indicates session was already stopped
      const result = await response.json()
      console.log(`[LeadChatClient] Stop response:`, result)
      
      if (channelRef.current) {
        console.log(`[LeadChatClient] Unsubscribing from realtime channel`)
        await channelRef.current.unsubscribe()
        channelRef.current = null
      }
      
      setIsChatActive(false)
      setConnectionStatus('disconnected')
      // Keep chat history preserved in localStorage
      
      console.log(`[LeadChatClient] Chat stopped successfully`)
      
      toast({
        title: "Chat Paused", 
        description: result.data?.alreadyStopped 
          ? "Session was already inactive" 
          : "Chat history saved, you can resume anytime",
      })
    } catch (error) {
      console.log(`[LeadChatClient] Note: Session cleanup completed (${error instanceof Error ? error.message : error})`)
      
      // Still clean up the UI state
      if (channelRef.current) {
        await channelRef.current.unsubscribe()
        channelRef.current = null
      }
      setIsChatActive(false)
      setConnectionStatus('disconnected')
      
      toast({
        title: "Chat Paused",
        description: "Chat history saved, you can resume anytime",
      })
    }
  }

  const sendMessage = async (text?: string) => {
    const messageText = text || inputValue.trim()
    if (!messageText || isLoading || !isChatActive || !channelRef.current) return

    try {
      setIsLoading(true)
      
      // Add user message immediately
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        text: messageText,
        sender: "user",
        timestamp: new Date(),
      }
      
      setMessages(prev => [...prev, userMessage])
      setInputValue("")

      // Send message through Supabase channel
      await channelRef.current.send({
        type: "broadcast",
        event: "user_message",
        payload: {
          text: messageText,
          messageId: userMessage.id,
          userId: user.id,
        },
      })
    } catch (error) {
      console.error("Error sending message:", error)
      setIsLoading(false)
      toast({
        title: "Failed to Send Message",
        description: "Please try again",
        variant: "destructive",
      })
    }
  }

  const sendConversationStarter = (starter: string) => {
    sendMessage(starter)
  }

  const clearChatHistory = () => {
    try {
      localStorage.removeItem(chatHistoryKey)
      setMessages([])
      toast({
        title: "History Cleared",
        description: "Chat history has been cleared",
      })
    } catch (error) {
      console.warn('Failed to clear chat history:', error)
    }
  }

  // Cleanup on unmount and page navigation
  useEffect(() => {
    const handleBeforeUnload = () => {
      console.log(`[LeadChatClient] Page unload detected - cleaning up chat session`)
      if (isChatActive) {
        // Force stop without waiting for response since page is unloading
        fetch(`/api/sigma-engine/direct/stop/${lead.agentId}?force=true`, {
          method: "POST",
          keepalive: true // Ensures request completes even if page unloads
        }).catch(() => {
          // Silent cleanup - don't log errors during page unload
        })
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isChatActive) {
        console.log(`[LeadChatClient] Page hidden - stopping chat session`)
        stopDirectChat()
      }
    }

    // Add event listeners for cleanup
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      console.log(`[LeadChatClient] Component unmounting - cleaning up`)
      
      // Remove event listeners
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      
      // Clean up channel
      if (channelRef.current) {
        console.log(`[LeadChatClient] Unsubscribing from channel on unmount`)
        channelRef.current.unsubscribe()
        channelRef.current = null
      }
      
      // Stop chat session if active
      if (isChatActive) {
        console.log(`[LeadChatClient] Stopping active chat session on unmount`)
        fetch(`/api/sigma-engine/direct/stop/${lead.agentId}?force=true`, {
          method: "POST",
        }).catch(() => {
          // Silent cleanup - session may already be stopped
        })
      }
    }
  }, [isChatActive, lead.agentId])

  const conversationStarters = lead.enrichmentData?.conversationStarters || []
  const keyInsights = lead.enrichmentData?.keyInsights || []
  const topTopics = lead.enrichmentData?.topTopics || []
  
  // Generate user initials
  const userInitials = user.fullName
    ? user.fullName
        .split(" ")
        .map((name: string) => name[0])
        .join("")
        .toUpperCase()
    : "U"
  
  // Generate agent initials from character name
  const agentInitials = lead.character.name
    ? lead.character.name
        .split(" ")
        .map((name: string) => name[0])
        .join("")
        .toUpperCase()
    : "AI"

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="border-b bg-background-elevated px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Link href="/dashboard/overview">
              <Button variant="ghost" size="icon">
                <ArrowLeftIcon className="size-4" />
              </Button>
            </Link>
            
            <div className="size-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
              <img 
                src={`https://unavatar.io/twitter/${lead.twitterUsername}`}
                alt={`@${lead.twitterUsername}`}
                className="size-10 rounded-full"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement
                  const sibling = target.nextElementSibling as HTMLElement
                  target.style.display = 'none'
                  sibling.style.display = 'flex'
                }}
              />
              <div className="hidden size-10 rounded-full bg-muted items-center justify-center">
                <UserIcon className="size-5 text-muted-foreground" />
              </div>
            </div>
            
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold truncate">@{lead.twitterUsername}</h1>
                <a
                  href={`https://twitter.com/${lead.twitterUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground flex-shrink-0"
                >
                  <ExternalLinkIcon className="size-4" />
                </a>
              </div>
              <p className="text-sm text-muted-foreground truncate">
                <span className="max-sm:hidden">{lead.character.name} • </span>
                <span className={`${connectionStatus === 'connected' ? 'text-green-600' : connectionStatus === 'connecting' ? 'text-yellow-600' : 'text-red-600'}`}>
                  {connectionStatus === 'connected' ? 'Connected' : connectionStatus === 'connecting' ? 'Connecting...' : 'Disconnected'}
                </span>
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 ml-2">
            {messages.length > 0 && !isChatActive && (
              <Button variant="ghost" size="sm" onClick={clearChatHistory} className="flex-shrink-0 text-muted-foreground hover:text-destructive max-md:hidden">
                Clear History
              </Button>
            )}
            {isChatActive && (
              <Button variant="outline" size="sm" onClick={stopDirectChat} className="flex-shrink-0">
                <span className="max-md:hidden">Pause Chat</span>
                <span className="md:hidden">Pause</span>
              </Button>
            )}
            {/* Mobile menu button */}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
              className="flex-shrink-0 md:hidden"
            >
              <Menu className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile sidebar overlay */}
        {isMobileSidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsMobileSidebarOpen(false)} />
        )}
        
        {/* Sidebar with lead info */}
        <div className={`w-80 border-r bg-background-elevated p-4 overflow-y-auto transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${
          isMobileSidebarOpen 
            ? 'fixed inset-y-0 left-0 z-50 translate-x-0' 
            : 'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:-translate-x-full'
        }`}>
          {/* Mobile close button */}
          <div className="md:hidden flex justify-between items-center mb-4 pb-3 border-b">
            <h2 className="text-lg font-semibold">@{lead.twitterUsername}</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setIsMobileSidebarOpen(false)}
            >
              <X className="size-4" />
            </Button>
          </div>
          
          <div className="space-y-6">
            {/* Profile Info */}
            <div>
              <h3 className="font-medium mb-3">Profile</h3>
              <div className="space-y-3">
                {/* Show authentic bio first */}
                {lead.enrichmentData?.authenticProfile?.actualBio && (
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {lead.enrichmentData.authenticProfile.actualBio}
                    </p>
                  </div>
                )}

                {/* Fallback to original bio if no authentic bio */}
                {!lead.enrichmentData?.authenticProfile?.actualBio && lead.profileData?.bio && (
                  <p className="text-sm text-muted-foreground">
                    {lead.profileData.bio}
                  </p>
                )}

                {/* Show profile summary if available */}
                {lead.enrichmentData?.profileSummary && (
                  <div>
                    <h4 className="text-sm font-medium mb-1">About</h4>
                    <p className="text-sm text-muted-foreground">
                      {lead.enrichmentData.profileSummary}
                    </p>
                  </div>
                )}

                {/* Show current projects if available */}
                {lead.enrichmentData?.authenticProfile?.keyProjects && lead.enrichmentData.authenticProfile.keyProjects.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-1">Current Projects</h4>
                    <div className="space-y-1">
                      {lead.enrichmentData.authenticProfile.keyProjects.slice(0, 3).map((project, index) => (
                        <p key={index} className="text-sm text-muted-foreground">
                          • {project}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Show personality traits */}
                {lead.enrichmentData?.authenticProfile?.personalityTraits && lead.enrichmentData.authenticProfile.personalityTraits.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-1">Communication Style</h4>
                    <div className="flex flex-wrap gap-1">
                      {lead.enrichmentData.authenticProfile.personalityTraits.slice(0, 4).map((trait) => (
                        <Badge key={trait} variant="secondary" className="text-xs">
                          {trait}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Topics - Show authentic interests first, fallback to generic topics */}
            {((lead.enrichmentData?.authenticProfile?.actualInterests?.length ?? 0) > 0 || topTopics.length > 0) && (
              <div>
                <h3 className="font-medium mb-3">Areas of Interest</h3>
                <div className="flex flex-wrap gap-1">
                  {((lead.enrichmentData?.authenticProfile?.actualInterests?.length ?? 0) > 0 
                    ? lead.enrichmentData?.authenticProfile?.actualInterests ?? []
                    : topTopics
                  ).slice(0, 8).map((topic) => (
                    <Badge key={topic} variant="outline" className="text-xs">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Key Insights */}
            {keyInsights.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Key Insights</h3>
                <div className="space-y-2">
                  {keyInsights.slice(0, 3).map((insight, index) => (
                    <div key={index} className="text-sm text-muted-foreground bg-muted/30 p-2 rounded">
                      {insight}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Tweet */}
            {lead.profileData?.sampleTweet && (
              <div>
                <h3 className="font-medium mb-3">Recent Tweet</h3>
                <div className="bg-muted/30 rounded-md p-3 border-l-2 border-muted">
                  <p className="text-sm mb-2">{lead.profileData.sampleTweet.text}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>❤️ {lead.profileData.sampleTweet.likes}</span>
                    <span>🔄 {lead.profileData.sampleTweet.retweets}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Starters */}
            {!isChatActive && conversationStarters.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Conversation Starters</h3>
                <div className="space-y-2">
                  {conversationStarters.slice(0, 3).map((starter, index) => (
                    <button
                      key={index}
                      onClick={() => {
                        if (isChatActive) {
                          sendConversationStarter(starter)
                        }
                      }}
                      className="w-full text-left text-sm p-2 rounded bg-muted/30 hover:bg-muted/50 transition-colors text-muted-foreground"
                      disabled={!isChatActive}
                    >
                      <SparklesIcon className="size-3 inline mr-1" />
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {!isChatActive ? (
            /* Chat Start Screen */
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center space-y-6 max-w-2xl">
                <div className="space-y-3">
                  <div className="size-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                    <MessageCircleIcon className="size-8 text-primary" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-3xl font-bold tracking-tight">
                      {messages.length > 0 ? "Resume Conversation" : "Start Conversation"}
                    </h2>
                    <p className="text-lg text-muted-foreground max-w-lg mx-auto leading-relaxed">
                      {messages.length > 0 
                        ? `Continue your chat with @${lead.twitterUsername} (${messages.length} messages saved)`
                        : `Begin a direct chat with @${lead.twitterUsername} using their enriched character profile`
                      }
                    </p>
                  </div>
                </div>

                {conversationStarters.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-muted-foreground">
                      Ask about their business, products they're building, sales insights, or discovery questions for calls:
                    </p>
                    <div className="space-y-2">
                      {conversationStarters.slice(0, 3).map((starter, index) => (
                        <div 
                          key={index} 
                          className="text-sm p-3 rounded-lg bg-muted/40 border border-muted/60 text-foreground/80 text-left max-w-xl mx-auto leading-relaxed"
                        >
                          "{starter}"
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-1">
                  <Button 
                    onClick={startDirectChat}
                    disabled={isStarting}
                    size="lg"
                    className="px-8 py-4 text-base font-medium"
                  >
                    {isStarting ? (
                      <>
                        <LoaderIcon className="size-5 mr-3 animate-spin" />
                        {messages.length > 0 ? "Resuming..." : "Starting Chat..."}
                      </>
                    ) : (
                      <>
                        <MessageCircleIcon className="size-5 mr-3" />
                        {messages.length > 0 ? "Resume Chat" : "Start Chat"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            /* Active Chat */
            <>
              {/* Messages */}
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${message.sender === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {message.sender === "agent" && (
                        <div className="size-8 mt-1 rounded-full bg-muted flex items-center justify-center">
                          <img 
                            src={`https://unavatar.io/twitter/${lead.twitterUsername}`}
                            alt={`@${lead.twitterUsername}`}
                            className="size-8 rounded-full"
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement
                              const sibling = target.nextElementSibling as HTMLElement
                              target.style.display = 'none'
                              sibling.style.display = 'flex'
                            }}
                          />
                          <div className="hidden size-8 rounded-full bg-primary/10 items-center justify-center">
                            <span className="text-xs font-medium text-primary">
                              {agentInitials}
                            </span>
                          </div>
                        </div>
                      )}
                      
                      <div className={`max-w-[70%] ${message.sender === "user" ? "order-first" : ""}`}>
                        <div
                          className={`rounded-lg px-3 py-2 ${
                            message.sender === "user"
                              ? "bg-primary text-primary-foreground ml-auto"
                              : "bg-muted"
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                        </div>
                        
                        <div className={`flex items-center gap-2 mt-1 text-xs text-muted-foreground ${
                          message.sender === "user" ? "justify-end" : "justify-start"
                        }`}>
                          <span>{message.timestamp.toLocaleTimeString()}</span>
                          {message.metadata?.reasoning && (
                            <span title={message.metadata.reasoning}>• reasoning available</span>
                          )}
                        </div>
                      </div>
                      
                      {message.sender === "user" && (
                        <div className="size-8 mt-1 rounded-full bg-muted flex items-center justify-center">
                          <span className="text-xs font-medium text-muted-foreground">
                            {userInitials}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                  
                  {isLoading && (
                    <div className="flex gap-3 justify-start">
                      <div className="size-8 mt-1 rounded-full bg-muted flex items-center justify-center">
                        <img 
                          src={`https://unavatar.io/twitter/${lead.twitterUsername}`}
                          alt={`@${lead.twitterUsername}`}
                          className="size-8 rounded-full"
                          onError={(e) => {
                            const target = e.currentTarget as HTMLImageElement
                            const sibling = target.nextElementSibling as HTMLElement
                            target.style.display = 'none'
                            sibling.style.display = 'flex'
                          }}
                        />
                        <div className="hidden size-8 rounded-full bg-primary/10 items-center justify-center">
                          <span className="text-xs font-medium text-primary">
                            {agentInitials}
                          </span>
                        </div>
                      </div>
                      <div className="bg-muted rounded-lg px-3 py-2">
                        <div className="flex items-center gap-1">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse" />
                            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse delay-100" />
                            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-pulse delay-200" />
                          </div>
                          <span className="text-xs text-muted-foreground ml-2">thinking...</span>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>
              </ScrollArea>

              {/* Input */}
              <div className="border-t p-4">
                {conversationStarters.length > 0 && messages.length === 0 && (
                  <div className="mb-3">
                    <p className="text-xs text-muted-foreground mb-2">Ask about their business, sales approach, or products:</p>
                    <div className="flex gap-2 flex-wrap">
                      {conversationStarters.slice(0, 2).map((starter, index) => (
                        <Button
                          key={index}
                          variant="outline"
                          size="sm"
                          onClick={() => sendConversationStarter(starter)}
                          className="text-xs h-7"
                        >
                          {starter.length > 50 ? starter.substring(0, 47) + "..." : starter}
                        </Button>
                      ))}
                    </div>
                    <Separator className="my-3" />
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Input
                    ref={inputRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault()
                        sendMessage()
                      }
                    }}
                    placeholder={`Message @${lead.twitterUsername}...`}
                    disabled={isLoading || connectionStatus !== 'connected'}
                  />
                  <Button 
                    onClick={() => sendMessage()}
                    disabled={!inputValue.trim() || isLoading || connectionStatus !== 'connected'}
                    size="icon"
                  >
                    <SendIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}