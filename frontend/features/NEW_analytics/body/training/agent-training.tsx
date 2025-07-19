import React, { useState, useEffect, useRef } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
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
  const messagesContainerRef = useRef<HTMLDivElement>(null)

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
    if (channelRef.current) {
      try {
        await channelRef.current.unsubscribe()
        channelRef.current = null
      } catch (error) {
        console.error("Error unsubscribing from channel:", error)
      }
    }
    if (agentData.id) {
      try {
        // Stop the direct chat session with force flag
        await fetchWithAuthClient(
          `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/stop/${agentData.id}?force=true`,
          {
            method: "POST",
          },
        )
      } catch (error) {
        console.error("Failed to stop direct chat session:", error)
      }
    }
    setIsConnected(false)
    isInitializingRef.current = false
  }

  // Initialize DirectClient connection
  useEffect(() => {
    const initializeDirectClient = async () => {
      // Prevent multiple initializations
      if (isInitializingRef.current || channelRef.current) {
        return
      }

      isInitializingRef.current = true

      try {
        // Start direct chat session
        const response = await fetchWithAuthClient(
          `${process.env.NEXT_PUBLIC_GO_API_URL}/direct/start/${agentData.id}`,
          {
            method: "POST",
          },
        )

        if (!response.ok) {
          throw new Error("Failed to start direct chat session")
        }

        await response.json()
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
          const { result } = payload.payload
          if (result.type === "memory_search") {
            // Display memory search results
            const memoryMessage: DirectChatMessage = {
              id: `memory-${Date.now()}-${Math.random()}`,
              text: `Memory Search Results:\n${result.summary}\n\nFound ${result.memories.length} memories.`,
              sender: "agent",
              timestamp: new Date(),
              metadata: { type: "memory_search", data: result },
            }
            setMessages((prev) => [...prev, memoryMessage])
          }
          setIsLoading(false)
        })

        // Subscribe to channel
        channel.subscribe((status: string) => {
          if (status === "SUBSCRIBED") {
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
          }
        })

        toast({
          title: "Connected",
          description: "Connected to your agent successfully!",
        })
      } catch (error) {
        console.error("Failed to initialize DirectClient:", error)
        toast({
          title: "Connection Error",
          description: "Failed to connect to your agent. Please refresh the page.",
          variant: "destructive",
        })
      } finally {
        isInitializingRef.current = false
      }
    }

    if (agentData.id && !isInitializingRef.current) {
      initializeDirectClient()
    }

    // Add beforeunload event listener for cleanup
    const handleBeforeUnload = () => {
      cleanup()
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    // Cleanup function
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
      cleanup()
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
    <div className="flex flex-col gap-6 p-6">
      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Side - Chat Interface */}
        <CharacterFileHistory />
        <Card className="flex h-[700px] flex-col rounded-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainIcon className="h-5 w-5" />
              Chat with {agentData.name}
              <Badge variant={isConnected ? "default" : "secondary"}>
                {isConnected ? "Connected" : "Connecting..."}
              </Badge>
            </CardTitle>
            <CardDescription>
              Interact with your agent to test and improve its responses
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
              <div className="flex gap-2">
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
                  className="min-h-[60px] max-h-[120px] flex-1 rounded-lg resize-none"
                  disabled={!isConnected}
                  rows={2}
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!message.trim() || isLoading || !isConnected}
                  size="icon"
                  className="h-[60px] w-[60px] rounded-lg flex-shrink-0"
                >
                  <SendIcon className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleMemorySearch("What do you remember about recent posts?")}
                  variant="outline"
                  size="sm"
                  disabled={!isConnected || isLoading}
                  className="flex-1"
                >
                  <BrainIcon className="mr-2 h-4 w-4" />
                  Search Recent Posts
                </Button>
                <Button
                  onClick={() => handleMemorySearch("What interactions have you had recently?")}
                  variant="outline"
                  size="sm"
                  disabled={!isConnected || isLoading}
                  className="flex-1"
                >
                  <UserIcon className="mr-2 h-4 w-4" />
                  Search Interactions
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Side - Memory and Behavior Settings */}
        <div className="flex h-[700px] flex-col gap-6">
          {/* Additional Memories */}
          <Card className="flex flex-1 flex-col rounded-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PlusIcon className="h-5 w-5" />
                Additional Context
              </CardTitle>
              <CardDescription>
                Add new data sources to improve your agent's knowledge
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col space-y-4">
              <div className="space-y-2">
                <Label htmlFor="memory-type">Memory Type</Label>
                <Select value={selectedMemoryType} onValueChange={setSelectedMemoryType}>
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Select memory type to add" />
                  </SelectTrigger>
                  <SelectContent>
                    {memoryOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <option.icon className="h-4 w-4" />
                          {option.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Memory Form */}
              {selectedMemoryType && (
                <div className="space-y-4 border-t pt-4">
                  {renderMemoryForm()}
                  <div className="flex gap-2">
                    <Button onClick={handleAddMemory} className="flex-1 rounded-lg">
                      <CheckIcon className="mr-2 h-4 w-4" />
                      Add Memory
                    </Button>
                    <Button
                      onClick={() => setSelectedMemoryType("")}
                      variant="outline"
                      size="icon"
                      className="rounded-lg"
                    >
                      <XIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Added Memories */}
              {addedMemories.length > 0 && (
                <div className="flex-1 space-y-3 overflow-y-auto border-t pt-4">
                  <Label>Added Memories</Label>
                  <div className="space-y-2">
                    {addedMemories.map((memory) => (
                      <div
                        key={memory.id}
                        className="flex items-center justify-between rounded-lg border p-3"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{memory.label}</Badge>
                          <span className="text-muted-foreground truncate text-sm">
                            {memory.value}
                          </span>
                        </div>
                        <Button
                          onClick={() => handleRemoveMemory(memory.id)}
                          variant="ghost"
                          size="sm"
                          className="rounded-lg"
                        >
                          <XIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Behavior Sliders */}
          <Card className="flex flex-1 flex-col rounded-lg">
            <CardHeader>
              <CardTitle>Agent Behavior</CardTitle>
              <CardDescription>
                Adjust your agent's personality and communication style
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col space-y-6">
              <div className="grid flex-1 grid-cols-1 gap-6">
                <div className="space-y-3">
                  <Label className="flex items-center justify-between">
                    <span>Casual</span>
                    <span>Formal</span>
                  </Label>
                  <Slider
                    value={behaviorValues.formality}
                    onValueChange={(value) =>
                      setBehaviorValues((prev) => ({ ...prev, formality: value }))
                    }
                    previewValues
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="flex items-center justify-between">
                    <span>Literal</span>
                    <span>Creative</span>
                  </Label>
                  <Slider
                    value={behaviorValues.creativity}
                    onValueChange={(value) =>
                      setBehaviorValues((prev) => ({ ...prev, creativity: value }))
                    }
                    previewValues
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="flex items-center justify-between">
                    <span>Serious</span>
                    <span>Humorous</span>
                  </Label>
                  <Slider
                    value={behaviorValues.humor}
                    onValueChange={(value) =>
                      setBehaviorValues((prev) => ({ ...prev, humor: value }))
                    }
                    previewValues
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="flex items-center justify-between">
                    <span>Neutral</span>
                    <span>Friendly</span>
                  </Label>
                  <Slider
                    value={behaviorValues.friendliness}
                    onValueChange={(value) =>
                      setBehaviorValues((prev) => ({ ...prev, friendliness: value }))
                    }
                    previewValues
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="flex items-center justify-between">
                    <span>Conversational</span>
                    <span>Educational</span>
                  </Label>
                  <Slider
                    value={behaviorValues.educational}
                    onValueChange={(value) =>
                      setBehaviorValues((prev) => ({ ...prev, educational: value }))
                    }
                    previewValues
                    max={100}
                    step={5}
                    className="w-full"
                  />
                </div>
              </div>

              <Button className="w-full rounded-lg" variant="outline">
                Save Behavior Changes
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
