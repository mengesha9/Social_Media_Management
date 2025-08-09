import React, { useState, useEffect, useRef, useCallback } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"
import { toast } from "@/utils/toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { createClient } from "@/lib/supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"
import { trackFeatureDiscovery } from "@/lib/posthog-product-events"
import UnifiedFileUpload from "@/features/knowledge/unified-file-upload"

// Add interface for better error handling
interface DirectClientError {
  message: string;
  details?: any;
  code?: string;
}

import {
  BrainIcon,
  SendIcon,
  Loader2Icon,
} from "lucide-react"


interface DirectChatMessage {
  id: string
  text: string
  sender: "user" | "agent"
  timestamp: Date
  metadata?: Record<string, any>
}

export default function AgentTraining() {
  const { agentData, setAgentData, user, refreshAgentData } = useAgentAnalytics()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const isInitializingRef = useRef(false)
  const cleanupPromiseRef = useRef<Promise<void> | null>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const initTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const documentChannelRef = useRef<RealtimeChannel | null>(null)

  // Chat interface state
  const [message, setMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isConnected, setIsConnected] = useState(false)

  // Set up real-time document updates
  const setupDocumentListener = useCallback(() => {
    if (!agentData?.id || documentChannelRef.current) return

    const supabase = createClient()
    
    const channel = supabase
      .channel('document-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'document_uploads',
          filter: `agent_id=eq.${agentData.id}`
        },
        (payload) => {
          
          // Update the specific document in agentData
          setAgentData(prev => ({
            ...prev,
            documents: prev.documents?.map(doc => 
              doc.id === payload.new.id 
                ? { ...doc, ...payload.new }
                : doc
            ) || []
          }))
        }
      )
      .subscribe((status) => {
        console.log(`[DEBUG] Document listener subscription status: ${status}`)
      })

    documentChannelRef.current = channel
  }, [agentData?.id, setAgentData])

  // Clean up document listener
  const cleanupDocumentListener = useCallback(() => {
    if (documentChannelRef.current) {
      documentChannelRef.current.unsubscribe()
      documentChannelRef.current = null
    }
  }, [])
  const [messages, setMessages] = useState<DirectChatMessage[]>([])





  // Track feature discovery when component mounts
  useEffect(() => {
    if (agentData?.id) {
      trackFeatureDiscovery('knowledge_base', 'discovered', agentData.id)
    }
  }, [agentData?.id])

  // Set up document change listener
  useEffect(() => {
    setupDocumentListener()
    return cleanupDocumentListener
  }, [setupDocumentListener, cleanupDocumentListener])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    const scrollToBottom = () => {
      // Only scroll the container, not the entire page
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight
      }
    }

    // Scroll immediately
    scrollToBottom()

    // Also scroll after a delay to ensure DOM has updated
    const timeoutId = setTimeout(scrollToBottom, 100)

    return () => clearTimeout(timeoutId)
  }, [messages, isLoading])

  // Cleanup function
  const cleanup = async () => {
    if (cleanupPromiseRef.current) {
      return cleanupPromiseRef.current;
    }

    cleanupPromiseRef.current = (async () => {
      try {
        setIsConnected(false);
        isInitializingRef.current = false;

        // First, unsubscribe from channel with timeout
        if (channelRef.current) {
          try {
            await Promise.race([
              channelRef.current.unsubscribe(),
              new Promise((_, reject) => 
                setTimeout(() => reject(new Error("Unsubscribe timeout")), 5000)
              )
            ]);
          } catch (error) {
            console.error("Error unsubscribing from channel:", error);
          } finally {
            channelRef.current = null;
          }
        }

        // Then stop the direct chat session with retries
        if (agentData.id) {
          const maxRetries = 2;
          for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
              const controller = new AbortController();
              const timeoutId = setTimeout(() => controller.abort(), 8000); // Increased timeout

              await fetchWithAuthClient(
                `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/stop/${agentData.id}?force=true`,
                {
                  method: "POST",
                  signal: controller.signal,
                },
              );
              
              clearTimeout(timeoutId);
              break; // Success, exit retry loop
              
            } catch (error) {
              console.error(`Cleanup attempt ${attempt} failed:`, error);
              
              if (attempt === maxRetries) {
                console.warn("All cleanup attempts failed, but continuing with state reset");
              } else {
                // Wait before retry
                await new Promise(resolve => setTimeout(resolve, 1000));
              }
            }
          }
        }
      } finally {
        // Always reset state
        setIsConnected(false);
        isInitializingRef.current = false;
        cleanupPromiseRef.current = null;
      }
    })();

    return cleanupPromiseRef.current;
  };

  // Add helper function for force cleanup
  const forceBackendCleanup = async () => {
    try {
      const response = await fetchWithAuthClient(
        `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/stop/${agentData.id}?force=true`,
        {
          method: "POST",
        },
      );
      
      if (!response.ok) {
        console.warn("Force cleanup failed:", response.statusText);
      }
    } catch (error) {
      console.warn("Force cleanup error:", error);
    }
  };

  // Initialize DirectClient connection
  useEffect(() => {
    const initializeDirectClient = async () => {
      // Wait for any pending cleanup with longer timeout
      if (cleanupPromiseRef.current) {
        try {
          await Promise.race([
            cleanupPromiseRef.current,
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error("Cleanup timeout")), 10000)
            )
          ]);
        } catch (error) {
          console.error("Error during cleanup:", error);
          // Reset state if cleanup fails
          isInitializingRef.current = false;
          channelRef.current = null;
          cleanupPromiseRef.current = null;
        }
      }

      // Prevent multiple initializations with better checking
      if (isInitializingRef.current || channelRef.current) {
        return;
      }

      isInitializingRef.current = true;

      // Add retry logic for backend start
      let lastError: DirectClientError | null = null;
      
      try {
        const maxRetries = 3;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            const response = await fetchWithAuthClient(
              `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/start/${agentData.id}`,
              {
                method: "POST",
              },
            );

            if (!response.ok) {
              const errorBody = await response.text();
              lastError = {
                message: `HTTP ${response.status}: ${response.statusText}`,
                details: errorBody,
                code: response.status.toString()
              };
              
              // If it's a 400 or 409 (client already running/conflict), force stop and retry
              if ((response.status === 400 || response.status === 409) && attempt < maxRetries) {
                // Show user-friendly message only on first retry
                if (attempt === 1) {
                  toast({
                    title: "Connecting...",
                    description: "Resolving connection conflict, please wait...",
                  });
                }
                
                await forceBackendCleanup();
                // Longer wait for 409 conflicts as they indicate timing issues
                const waitTime = response.status === 409 ? 2000 : 1000;
                await new Promise(resolve => setTimeout(resolve, waitTime));
                continue;
              }
              
              throw new Error(lastError.message);
            }

            const sessionData = await response.json();
            break; // Success, exit retry loop
            
          } catch (error) {
            console.error(`Attempt ${attempt} failed:`, error);
            lastError = {
              message: error instanceof Error ? error.message : "Unknown error",
              details: error
            };
            
            if (attempt === maxRetries) {
              throw error;
            }
            
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, attempt * 1000));
          }
        }

        // Create supabase client
        const supabase = createClient();

        // Set up Supabase realtime channel with better error handling
        const channelName = `${agentData.id}-realtime-chat`;
        const channel = supabase.channel(channelName);

        // Listen for agent messages
        channel.on("broadcast", { event: "agent_message" }, (payload: any) => {
          const { messageId, text, timestamp, metadata } = payload.payload;
          const agentMessage: DirectChatMessage = {
            id: messageId,
            text,
            sender: "agent",
            timestamp: new Date(timestamp),
            metadata,
          };
          setMessages((prev) => [...prev, agentMessage]);
          setIsLoading(false);
        });

        // Listen for tool results
        channel.on("broadcast", { event: "tool_result" }, (payload: any) => {
          const { result } = payload.payload;
          if (result.type === "memory_search") {
            const memoryMessage: DirectChatMessage = {
              id: `memory-${Date.now()}-${Math.random()}`,
              text: `Memory Search Results:\n${result.summary}\n\nFound ${result.memories.length} memories.`,
              sender: "agent",
              timestamp: new Date(),
              metadata: { type: "memory_search", data: result },
            };
            setMessages((prev) => [...prev, memoryMessage]);
          }
          setIsLoading(false);
        });

        // Subscribe with longer timeout and better error handling
        await new Promise<void>((resolve, reject) => {
          let subscribed = false;
          const timeoutId = setTimeout(() => {
            if (!subscribed) {
              reject(new Error("Supabase subscription timeout after 20 seconds"));
            }
          }, 20000); // Increased to 20 seconds for production

          channel.subscribe((status: string) => {
            if (subscribed) return;

            if (status === "SUBSCRIBED") {
              subscribed = true;
              clearTimeout(timeoutId);
              setIsConnected(true);
              channelRef.current = channel;
              
              // Add welcome message
              const welcomeMessage: DirectChatMessage = {
                id: `agent-welcome-${Date.now()}`,
                text: "Hey! What's on your mind? I can share my thoughts, experiences, or just chat about whatever interests you. Feel free to ask me anything!",
                sender: "agent",
                timestamp: new Date(),
              };
              setMessages([welcomeMessage]);
              resolve();
            } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
              subscribed = true;
              clearTimeout(timeoutId);
              reject(new Error(`Supabase channel error: ${status}`));
            }
            // Handle other statuses like "CONNECTING" - just wait
          });
        });

        toast({
          title: "Connected",
          description: "Connected to your agent successfully!",
        });

      } catch (error) {
        console.error("Failed to initialize DirectClient:", error);
        
        // Enhanced error reporting with user-friendly messages
        let errorMessage = "Failed to connect to your agent.";
        if (lastError) {
          // Make conflict errors more user-friendly
          if (lastError.code === "409" || lastError.code === "400") {
            errorMessage = "Your agent is busy right now. Please try refreshing the page in a few seconds.";
          } else {
            errorMessage += ` Error: ${lastError.message}`;
            if (lastError.code && lastError.code !== "409" && lastError.code !== "400") {
              errorMessage += ` (Code: ${lastError.code})`;
            }
          }
        }
        
        toast({
          title: "Connection Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        isInitializingRef.current = false;
      }
    }

    if (agentData.id && !isInitializingRef.current) {
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current);
      }

      // Increased debounce for production
      initTimeoutRef.current = setTimeout(() => {
        initializeDirectClient();
      }, 1000); // Increased from 500ms to 1000ms
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      // Start cleanup immediately (don't wait for it)
      cleanup();
      // Don't prevent page unload
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current);
      }
      // Start cleanup but don't block component unmount
      void cleanup();
    };
  }, [agentData.id])

  // Handle memory search
  const handleMemorySearch = async (query: string) => {
    if (!isConnected || !channelRef.current) {
      toast({
        title: "Not Connected",
        description: "Please wait for the connection to be established.",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    try {
      await channelRef.current.send({
        type: "broadcast",
        event: "tool_call",
        payload: {
          toolName: "memory_search",
          query,
          messageId: `memory-${Date.now()}`,
        },
      })
    } catch (error) {
      console.error("Failed to search memories:", error)
      toast({
        title: "Error",
        description: "Failed to search memories. Please try again.",
        variant: "destructive",
      })
      setIsLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!message.trim() || !isConnected || !channelRef.current) return

    const messageId = `user-${Date.now()}`
    const userMessage: DirectChatMessage = {
      id: messageId,
      text: message,
      sender: "user",
      timestamp: new Date(),
    }

    // Add user message to local state
    setMessages((prev) => [...prev, userMessage])
    setMessage("")
    setIsLoading(true)

    try {
      // Send message to agent via Supabase realtime
      await channelRef.current.send({
        type: "broadcast",
        event: "user_message",
        payload: {
          messageId,
          text: message,
          timestamp: new Date().toISOString(),
        },
      })
    } catch (error) {
      console.error("Failed to send message:", error)
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      })
      setIsLoading(false)
    }
  }




  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 sm:p-6 h-[calc(100vh-8rem)]">
      {/* Left Side - Knowledge Base Upload */}
      <div className="flex-1 lg:max-w-[50%] flex flex-col min-h-0">
        <UnifiedFileUpload
          agentId={agentData.id}
          images={agentData.images}
          documents={agentData.documents}
          onImagesUpdate={(images) => setAgentData(prev => ({ ...prev, images }))}
          onDocumentsUpdate={(documents) => setAgentData(prev => ({ ...prev, documents }))}
        />
      </div>

      {/* Right Side - Chat Interface */}
      <div className="flex-1 lg:max-w-[50%] flex flex-col min-h-0">
        <Card className="flex h-full flex-col">
          <CardHeader className="pb-3 sm:pb-6">
            <CardTitle className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex items-center gap-2">
                <BrainIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="text-lg sm:text-xl">Chat with {agentData.name}</span>
              </div>
              <Badge variant={isConnected ? "default" : "secondary"} className="w-fit">
                {isConnected ? "Connected" : "Connecting..."}
              </Badge>
            </CardTitle>
            <CardDescription className="flex items-center gap-2">
              Interact with your agent to test and improve its responses
              <TooltipProvider>
                <Tooltip delayDuration={0}>
                  <TooltipTrigger asChild>
                    <span className="inline-flex cursor-help select-none items-center rounded-full border border-current px-2 py-0.5 text-xs gap-1">
                      Beta
                      <span>?</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent 
                    side="top"
                    className="bg-background/95 border-border text-muted-foreground backdrop-blur-sm"
                  >
                    <div className="space-y-2">
                      <p>Chat with your digital twin to understand its personality and capabilities.</p>
                      <p>Test sales, marketing, and personality responses. Explore what it observes in your feed and trending topics.</p>
                      <p className="text-xs italic">Note: Responses may be inaccurate as this is an early feature.</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col overflow-hidden p-3 sm:p-4">
            {/* Messages - Fixed height with proper scrolling */}
            <div
              ref={messagesContainerRef}
              className="bg-muted/10 flex-1 space-y-2 sm:space-y-3 overflow-y-auto rounded-lg border p-3 sm:p-4"
              style={{ minHeight: 0 }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[80%] rounded-lg px-3 py-2 sm:px-4 ${
                      msg.sender === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border"
                    }`}
                  >
                    <p className="text-xs sm:text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                    <span className="mt-1 block text-[10px] sm:text-xs opacity-60">
                      {msg.timestamp.toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-background max-w-[80%] rounded-lg border px-4 py-2">
                    <div className="flex items-center gap-2">
                      <Loader2Icon className="h-4 w-4 animate-spin" />
                      <span className="text-sm">Agent is thinking...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Input - Fixed height area */}
            <div className="mt-3 sm:mt-4 space-y-2 flex-shrink-0">
              <div className="flex gap-2 items-end">
                <Textarea
                  placeholder={isConnected ? "Type your message here..." : "Connecting to agent..."}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !isLoading) {
                      e.preventDefault()
                      handleSendMessage()
                    }
                  }}
                  className="min-h-[40px] max-h-[100px] flex-1 rounded-lg resize-none"
                  disabled={!isConnected}
                  rows={1}
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!message.trim() || isLoading || !isConnected}
                  size="sm"
                  className="h-[40px] w-[40px] rounded-full flex-shrink-0 p-0"
                >
                  <SendIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
