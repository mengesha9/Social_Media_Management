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
    // Return existing cleanup promise if one is in progress
    if (cleanupPromiseRef.current) {
      return cleanupPromiseRef.current
    }

    // Create new cleanup promise
    cleanupPromiseRef.current = (async () => {
      try {
        // Set disconnected state immediately
        setIsConnected(false)
        isInitializingRef.current = false

        // First, unsubscribe from channel
        if (channelRef.current) {
          try {
            await channelRef.current.unsubscribe()
            console.log("Successfully unsubscribed from channel")
          } catch (error) {
            console.error("Error unsubscribing from channel:", error)
          } finally {
            channelRef.current = null
          }
        }

        // Then stop the direct chat session with a reasonable timeout
        if (agentData.id) {
          try {
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

            await fetchWithAuthClient(
              `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/stop/${agentData.id}?force=true`,
              {
                method: "POST",
                signal: controller.signal,
              },
            )
            
            clearTimeout(timeoutId)
            console.log("Successfully stopped direct chat session")
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
              console.warn("Direct chat session stop timed out, but continuing cleanup")
            } else {
              console.error("Failed to stop direct chat session:", error)
            }
          }
        }
      } finally {
        // Always reset state regardless of errors
        setIsConnected(false)
        isInitializingRef.current = false
        cleanupPromiseRef.current = null
      }
    })()

    return cleanupPromiseRef.current
  }

  // Initialize DirectClient connection
  useEffect(() => {
    const initializeDirectClient = async () => {
      // Wait for any pending cleanup to complete
      if (cleanupPromiseRef.current) {
        try {
          await cleanupPromiseRef.current
        } catch (error) {
          console.error("Error during cleanup:", error)
        }
      }

      // Prevent multiple initializations
      if (isInitializingRef.current || channelRef.current) {
        return
      }

      isInitializingRef.current = true

      // Retry configuration
      const MAX_RETRIES = 8 // ~60 seconds total with exponential backoff
      let retryCount = 0
      
      const attemptConnection = async (): Promise<boolean> => {
        try {
          // Start direct chat session
          const response = await fetchWithAuthClient(
            `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/start/${agentData.id}`,
            {
              method: "POST",
            },
          )

          if (!response.ok) {
            const errorText = await response.text()
            let errorData
            try {
              errorData = JSON.parse(errorText)
            } catch {
              errorData = { message: errorText }
            }

            // Check if this is a recoverable error (client already running)
            if (response.status === 400 && 
                (errorData.error === "Direct client already running" || 
                 errorData.message?.includes("already active") ||
                 errorData.message?.includes("already running"))) {
              
              // This is recoverable - backend cleanup in progress
              console.log(`DirectClient still cleaning up, retry ${retryCount + 1}/${MAX_RETRIES}`)
              return false // Indicate retry needed
            }
            
            // For other errors, throw to handle as before
            throw new Error(`Failed to start direct chat session: ${errorData.message || response.statusText}`)
          }

          await response.json()
          return true // Success
          
        } catch (error) {
          // Network errors or other non-recoverable errors
          if (retryCount < 2) {
            // Give a couple retries for network issues
            console.log(`Network error, retry ${retryCount + 1}/${MAX_RETRIES}:`, error)
            return false
          }
          throw error // Re-throw after a few network retries
        }
      }

      const connectWithRetry = async () => {
        while (retryCount < MAX_RETRIES) {
          const success = await attemptConnection()
          if (success) {
            break // Connection successful
          }
          
          retryCount++
          if (retryCount >= MAX_RETRIES) {
            throw new Error("Failed to connect after multiple attempts. The agent may be busy - please try again in a moment.")
          }
          
          // Exponential backoff: 1s, 2s, 4s, 8s, 8s, 8s, 8s, 8s
          const delay = Math.min(1000 * Math.pow(2, retryCount - 1), 8000)
          console.log(`Waiting ${delay}ms before retry...`)
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }

      try {
        // Show loading state immediately
        setIsLoading(true)
        
        // Attempt connection with retries
        await connectWithRetry()

        // Session data is available if needed

        // Create supabase client inside useEffect to prevent re-creation
        const supabase = createClient()

        // Set up Supabase realtime channel
        const channelName = `${agentData.id}-realtime-chat`
        const channel = supabase.channel(channelName)

        // Listen for agent messages
        channel.on("broadcast", { event: "agent_message" }, (payload: any) => {
          const { messageId, text, timestamp, metadata } = payload.payload
          const agentMessage: DirectChatMessage = {
            id: messageId,
            text,
            sender: "agent",
            timestamp: new Date(timestamp),
            metadata,
          }
          setMessages((prev) => [...prev, agentMessage])
          setIsLoading(false)
        })

        // Listen for tool results
        channel.on("broadcast", { event: "tool_result" }, (payload: any) => {
          const { messageId, result, timestamp } = payload.payload
          const toolMessage: DirectChatMessage = {
            id: messageId,
            text: `Tool result: ${JSON.stringify(result, null, 2)}`,
            sender: "agent",
            timestamp: new Date(timestamp),
            metadata: { type: "tool_result", result },
          }
          setMessages((prev) => [...prev, toolMessage])
          setIsLoading(false)
        })

        // Subscribe to channel with retry logic
        await new Promise<void>((resolve, reject) => {
          let subscribed = false
          const timeoutId = setTimeout(() => {
            if (!subscribed) {
              reject(new Error("Subscription timeout"))
            }
          }, 15000) // Increased timeout for production

          channel.subscribe((status: string) => {
            if (subscribed) return // Prevent multiple calls

            if (status === "SUBSCRIBED") {
              subscribed = true
              clearTimeout(timeoutId)
              setIsConnected(true)
              channelRef.current = channel
              
              // Add welcome message from agent
              const welcomeMessage: DirectChatMessage = {
                id: `agent-welcome-${Date.now()}`,
                text: "Hey! Chat with me to test responses and explore my behavior. I can share recent trends and insights I've gathered. Note: This is a beta feature - memory updates coming soon.",
                sender: "agent",
                timestamp: new Date(),
              }
              setMessages([welcomeMessage])
              resolve()
            } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
              subscribed = true
              clearTimeout(timeoutId)
              reject(new Error(`Failed to subscribe to channel: ${status}`))
            }
          })
        })

        toast({
          title: "Connected",
          description: "Connected to your agent successfully!",
        })
      } catch (error) {
        console.error("Failed to initialize DirectClient:", error)
        
        // If it's a channel error, try to force cleanup the backend state
        if (error instanceof Error && error.message.includes("CHANNEL_ERROR")) {
          try {
            await fetchWithAuthClient(
              `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/stop/${agentData.id}?force=true`,
              {
                method: "POST",
              },
            )
          } catch (cleanupError) {
            console.error("Failed to force cleanup:", cleanupError)
          }
        }

        // Only show error toast after all retries exhausted
        toast({
          title: "Connection Error",
          description: error instanceof Error ? error.message : "Failed to connect to your agent. Please try again in a moment.",
          variant: "destructive",
        })
      } finally {
        isInitializingRef.current = false
        setIsLoading(false)
      }
    }

    if (agentData.id && !isInitializingRef.current) {
      // Clear any existing timeout
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current)
      }

      // Increase debounce time to allow cleanup to complete
      initTimeoutRef.current = setTimeout(() => {
        initializeDirectClient()
      }, 500) // Increased from 300ms to 500ms
    }

    // Add beforeunload event listener for cleanup
    const handleBeforeUnload = () => {
      cleanup()
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    // Cleanup function
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
      // Clear any pending initialization timeout
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current)
      }
      // Use void to handle the promise without blocking
      void cleanup()
    }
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
