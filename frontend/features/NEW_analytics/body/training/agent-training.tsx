import React, { useState, useEffect, useRef } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"
import { useDropzone, FileRejection } from "react-dropzone"
import { toast } from "@/utils/toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { createClient } from "@/lib/supabase/client"
import { RealtimeChannel } from "@supabase/supabase-js"
import CharacterFileHistory from "./char-history/character-file-history"

// Add interface for better error handling
interface DirectClientError {
  message: string;
  details?: any;
  code?: string;
}

import {
  BrainIcon,
  SendIcon,
  PlusIcon,
  HashIcon,
  Building2Icon,
  FileTextIcon,
  ImageIcon,
  UserIcon,
  Loader2Icon,
  CheckIcon,
  XIcon,
  UploadIcon,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import AgentBrigs from "../brigs/brigs"

const MAX_FILE_SIZE = 250 * 1024 * 1024 // 250MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
}

interface DirectChatMessage {
  id: string
  text: string
  sender: "user" | "agent"
  timestamp: Date
  metadata?: Record<string, any>
}

export default function AgentTraining() {
  const { agentData } = useAgentAnalytics()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const isInitializingRef = useRef(false)
  const cleanupPromiseRef = useRef<Promise<void> | null>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const initTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Chat interface state
  const [message, setMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const [messages, setMessages] = useState<DirectChatMessage[]>([])

  // Memory selection state
  const [selectedMemoryType, setSelectedMemoryType] = useState("")
  const [memoryFormData, setMemoryFormData] = useState({
    website: "",
    documentFiles: [] as File[],
    photoFiles: [] as File[],
  })
  const [addedMemories, setAddedMemories] = useState<
    Array<{
      id: string
      type: string
      label: string
      value: string
    }>
  >([])


  // Behavior sliders state
  const [behaviorValues, setBehaviorValues] = useState({
    formality: [50],
    creativity: [50],
    humor: [50],
    friendliness: [50],
    educational: [50],
    conversational: [50],
  })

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
        console.log("Starting cleanup...");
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
            console.log("Successfully unsubscribed from channel");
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
              console.log("Successfully stopped direct chat session");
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
        console.log("Cleanup completed");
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
      } else {
        console.log("Force cleanup successful");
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
        console.log("DirectClient already initializing or connected");
        return;
      }

      isInitializingRef.current = true;

      // Add retry logic for backend start
      let lastError: DirectClientError | null = null;
      
      try {
        const maxRetries = 3;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            // Don't log first attempt to reduce noise
            if (attempt > 1) {
              console.log(`Starting DirectClient attempt ${attempt}/${maxRetries}`);
            }
            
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
                console.log(`Client conflict detected (${response.status}), forcing cleanup...`);
                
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
            console.log("Direct chat session started:", sessionData);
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
            console.log(`Channel subscription status: ${status}`);
            
            if (subscribed) return;

            if (status === "SUBSCRIBED") {
              subscribed = true;
              clearTimeout(timeoutId);
              setIsConnected(true);
              channelRef.current = channel;
              
              // Add welcome message
              const welcomeMessage: DirectChatMessage = {
                id: `agent-welcome-${Date.now()}`,
                text: "Hey! Chat with me to test responses and explore my behavior. I can share recent trends and insights I've gathered. Note: This is a beta feature - memory updates coming soon.",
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

  const memoryOptions = [
    { value: "website", label: "Website", icon: Building2Icon },
    { value: "document", label: "Document Upload", icon: FileTextIcon },
    { value: "photo", label: "Photo Upload", icon: ImageIcon },
  ]

  const handleAddMemory = () => {
    if (!selectedMemoryType) return

    const option = memoryOptions.find((opt) => opt.value === selectedMemoryType)
    if (!option) return

    let value = ""
    let isValid = false

    switch (selectedMemoryType) {
      case "website":
        value = memoryFormData.website
        isValid = value.trim() !== ""
        break
      case "document":
        value = `${memoryFormData.documentFiles.length} document(s)`
        isValid = memoryFormData.documentFiles.length > 0
        break
      case "photo":
        value = `${memoryFormData.photoFiles.length} photo(s)`
        isValid = memoryFormData.photoFiles.length > 0
        break
    }

    if (isValid) {
      const newMemory = {
        id: Date.now().toString(),
        type: selectedMemoryType,
        label: option.label,
        value: value,
      }
      setAddedMemories((prev) => [...prev, newMemory])
      // Reset form
      setSelectedMemoryType("")
      setMemoryFormData({
        website: "",
        documentFiles: [],
        photoFiles: [],
      })
    }
  }

  const handleRemoveMemory = (id: string) => {
    setAddedMemories((prev) => prev.filter((memory) => memory.id !== id))
  }

  const onDocumentDrop = (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    if (rejectedFiles.length > 0) {
      toast({
        title: "File upload error",
        description: "Some files were rejected. Please check file size and format.",
        variant: "destructive",
      })
    }

    if (acceptedFiles.length > 0) {
      setMemoryFormData((prev) => ({
        ...prev,
        documentFiles: [...prev.documentFiles, ...acceptedFiles],
      }))
    }
  }

  const onPhotoDrop = (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    if (rejectedFiles.length > 0) {
      toast({
        title: "File upload error",
        description: "Some files were rejected. Please check file size and format.",
        variant: "destructive",
      })
    }

    if (acceptedFiles.length > 0) {
      setMemoryFormData((prev) => ({
        ...prev,
        photoFiles: [...prev.photoFiles, ...acceptedFiles],
      }))
    }
  }

  const {
    getRootProps: getDocumentRootProps,
    getInputProps: getDocumentInputProps,
    isDragActive: isDocumentDragActive,
  } = useDropzone({
    onDrop: onDocumentDrop,
    accept: {
      "application/pdf": [".pdf"],
      "text/plain": [".txt"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    },
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  })

  const {
    getRootProps: getPhotoRootProps,
    getInputProps: getPhotoInputProps,
    isDragActive: isPhotoDragActive,
  } = useDropzone({
    onDrop: onPhotoDrop,
    accept: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/gif": [".gif"],
    },
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  })

  const removeFile = (fileType: "document" | "photo", index: number) => {
    if (fileType === "document") {
      setMemoryFormData((prev) => ({
        ...prev,
        documentFiles: prev.documentFiles.filter((_, i) => i !== index),
      }))
    } else {
      setMemoryFormData((prev) => ({
        ...prev,
        photoFiles: prev.photoFiles.filter((_, i) => i !== index),
      }))
    }
  }

  const renderMemoryForm = () => {
    switch (selectedMemoryType) {
      case "website":
        return (
          <div className="space-y-3">
            <Label htmlFor="website">Website URL</Label>
            <Input
              id="website"
              placeholder="https://example.com"
              value={memoryFormData.website}
              onChange={(e) => setMemoryFormData((prev) => ({ ...prev, website: e.target.value }))}
              className="rounded-lg"
            />
          </div>
        )
      case "document":
        return (
          <div className="space-y-3">
            <Label>Upload Documents</Label>
            <div
              {...getDocumentRootProps()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                isDocumentDragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50"
              }`}
            >
              <input {...getDocumentInputProps()} />
              <div className="flex flex-col items-center gap-2">
                <UploadIcon className="text-muted-foreground h-8 w-8" />
                <p className="text-muted-foreground text-sm">
                  {isDocumentDragActive
                    ? "Drop documents here"
                    : "Drag & drop documents, or click to select"}
                </p>
                <p className="text-muted-foreground text-xs">PDF, TXT, DOCX (max 250MB each)</p>
              </div>
            </div>
            {memoryFormData.documentFiles.length > 0 && (
              <div className="space-y-2">
                {memoryFormData.documentFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <FileTextIcon className="h-4 w-4" />
                      <span className="text-sm">{file.name}</span>
                    </div>
                    <Button onClick={() => removeFile("document", index)} variant="ghost" size="sm">
                      <XIcon className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      case "photo":
        return (
          <div className="space-y-3">
            <Label>Upload Photos</Label>
            <div
              {...getPhotoRootProps()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                isPhotoDragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50"
              }`}
            >
              <input {...getPhotoInputProps()} />
              <div className="flex flex-col items-center gap-2">
                <ImageIcon className="text-muted-foreground h-8 w-8" />
                <p className="text-muted-foreground text-sm">
                  {isPhotoDragActive
                    ? "Drop photos here"
                    : "Drag & drop photos, or click to select"}
                </p>
                <p className="text-muted-foreground text-xs">PNG, JPG, GIF (max 250MB each)</p>
              </div>
            </div>
            {memoryFormData.photoFiles.length > 0 && (
              <div className="space-y-2">
                {memoryFormData.photoFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" />
                      <span className="text-sm">{file.name}</span>
                    </div>
                    <Button onClick={() => removeFile("photo", index)} variant="ghost" size="sm">
                      <XIcon className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Side - Evolution Map */}
        <CharacterFileHistory />
        
        {/* Right Side - Chat Interface */}
        <Card className="flex h-[500px] md:h-[700px] flex-col rounded-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainIcon className="h-5 w-5" />
              Chat with {agentData.name}
              <Badge variant={isConnected ? "default" : "secondary"}>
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

          <CardContent className="flex flex-1 flex-col overflow-hidden p-4">
            {/* Messages - Fixed height with proper scrolling */}
            <div
              ref={messagesContainerRef}
              className="bg-muted/20 flex-1 space-y-4 overflow-y-auto rounded-lg border p-4"
              style={{ minHeight: 0 }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-2 ${
                      msg.sender === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                    <span className="mt-1 block text-xs opacity-60">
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
            <div className="mt-4 space-y-2 flex-shrink-0">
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
              <div className="flex gap-2">
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="w-full">
        <AgentBrigs />
      </div>
    </div>
  )
}
