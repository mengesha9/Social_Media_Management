import React, { useState, useEffect, useRef, useCallback } from "react"
import { useAgentAnalytics, ImageUpload, DocumentUpload } from "../../analytics-provider"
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
import { uploadImagesToSupabase } from "../create/create-one-off-utils"
import { uploadDocumentsToSupabase } from "../create/document-upload-utils"
import { deleteImageWithStorage } from "@/mutations/agent/create/deleteImageWithStorage"
import { deleteDocumentWithStorage } from "@/mutations/agent/create/deleteDocumentWithStorage"
import { triggerImageDescription } from "@/mutations/agent/create/triggerImageDescription"
import { triggerDocumentSummary } from "@/mutations/agent/create/triggerDocumentParsing"
import { trackKnowledgeBaseUsage, trackFeatureDiscovery } from "@/lib/posthog-product-events"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

// Add interface for better error handling
interface DirectClientError {
  message: string;
  details?: any;
  code?: string;
}

import {
  BrainIcon,
  SendIcon,
  Building2Icon,
  FileTextIcon,
  ImageIcon,
  Loader2Icon,
  XIcon,
  UploadIcon,
  ImagePlusIcon,
  InfoIcon,
} from "lucide-react"

const MAX_FILE_SIZE = 250 * 1024 * 1024 // 250MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
}

// Image upload constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGE_COUNT = 50
const ACCEPTED_IMAGE_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/jpg": [".jpg"],
  "image/webp": [".webp"],
}

// Document upload constants
const MAX_DOCUMENT_SIZE = 250 * 1024 * 1024 // 250MB
const MAX_DOCUMENT_COUNT = 20
const ACCEPTED_DOCUMENT_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
}

const formatFileSize = (size: number) => {
  if (size < 1024) {
    return `${size}B`
  } else if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(0)}KB`
  } else if (size < 1024 * 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(0)}MB`
  } else {
    return `${(size / 1024 / 1024 / 1024).toFixed(0)}GB`
  }
}

const formatFileName = (name: string, cutoff: number = 25) => {
  const [baseName, extension] = name.split(".")
  if (baseName.length > cutoff) {
    return [`${baseName.slice(0, cutoff)}...`, extension]
  }
  return [baseName, extension]
}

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
    console.log(`[DEBUG] Setting up document listener for agent ${agentData.id}`)
    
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
          console.log('[DEBUG] Document updated via realtime:', payload)
          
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
    console.log(`[DEBUG] Document listener channel created for agent ${agentData.id}`)
  }, [agentData?.id, setAgentData])

  // Clean up document listener
  const cleanupDocumentListener = useCallback(() => {
    if (documentChannelRef.current) {
      documentChannelRef.current.unsubscribe()
      documentChannelRef.current = null
    }
  }, [])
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

  // Image upload state
  const [isImageUploading, setIsImageUploading] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [imageToDelete, setImageToDelete] = useState<ImageUpload | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Document upload state
  const [isDocumentUploading, setIsDocumentUploading] = useState(false)
  const [deleteDocumentDialogOpen, setDeleteDocumentDialogOpen] = useState(false)
  const [documentToDelete, setDocumentToDelete] = useState<DocumentUpload | null>(null)
  const [isDeletingDocument, setIsDeletingDocument] = useState(false)


  // Behavior sliders state
  const [behaviorValues, setBehaviorValues] = useState({
    formality: [50],
    creativity: [50],
    humor: [50],
    friendliness: [50],
    educational: [50],
    conversational: [50],
  })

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

  const onMemoryDocumentDrop = (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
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
    getRootProps: getMemoryDocumentRootProps,
    getInputProps: getMemoryDocumentInputProps,
    isDragActive: isMemoryDocumentDragActive,
  } = useDropzone({
    onDrop: onMemoryDocumentDrop,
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

  // Image upload handlers for knowledge base
  const onImageDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    // Handle rejected files
    const errorCounts = {
      "file-too-large": 0,
      "file-too-small": 0,
      "file-not-supported": 0,
      duplicates: 0,
      other: 0,
    }

    rejectedFiles.forEach((rejection) => {
      const errorCode = rejection.errors[0].code
      if (errorCode in errorCounts) {
        errorCounts[errorCode as keyof typeof errorCounts]++
      } else {
        errorCounts["other"]++
      }
    })

    if (acceptedFiles.length > 0) {
      if (agentData.images.length + acceptedFiles.length > MAX_IMAGE_COUNT) {
        toast({
          title: "Too many images",
          description: `You can only have up to ${MAX_IMAGE_COUNT} images total`,
          variant: "destructive",
        })
        return
      }

      const newImages = acceptedFiles.filter(
        (file) => !agentData.images.some((img) => img.name === file.name && img.size === file.size),
      )

      if (newImages.length === 0) {
        errorCounts["duplicates"] += acceptedFiles.length
      } else if (newImages.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newImages.length
        errorCounts["duplicates"] += duplicateCount
      }

      // Helper to load image and check dimensions
      const checkImageDimensions = (file: File) =>
        new Promise<File | null>((resolve) => {
          const img = new Image()
          img.src = URL.createObjectURL(file)
          img.onload = () => {
            if (img.width < 400 || img.height < 400) {
              errorCounts["file-too-small"]++
              resolve(null)
            } else if (img.width > 8000 || img.height > 8000) {
              errorCounts["file-too-large"]++
              resolve(null)
            } else {
              resolve(file)
            }
          }
          img.onerror = () => {
            errorCounts["other"]++
            resolve(null)
          }
        })

      const checkedImages = await Promise.all(newImages.map((file) => checkImageDimensions(file)))
      const validImages = checkedImages.filter((img): img is File => !!img)

      if (validImages.length > 0) {
        setIsImageUploading(true)
        const { data, error } = await uploadImagesToSupabase(validImages as File[], agentData.id)

        if (data && !error) {
          // Track knowledge base file upload
          trackKnowledgeBaseUsage(
            'file_uploaded', 
            'image',
            data.reduce((total, img) => total + (img.size || 0), 0),
            agentData.id
          )

          // Trigger AI description generation
          const imageIds = data.map((img) => img.id)
          triggerImageDescription(imageIds)

          // Update local state with new images
          setAgentData((prev) => ({
            ...prev,
            images: [...prev.images, ...(data as ImageUpload[])],
          }))

          toast({
            title: "Images uploaded successfully",
            description: `${data.length} image${data.length > 1 ? "s" : ""} uploaded. AI descriptions are being generated.`,
          })
        } else {
          toast({
            title: "Error uploading images",
            description: "Please try again.",
            variant: "destructive",
          })
        }
        setIsImageUploading(false)
      }
    }

    const errorCountSum = Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0)
    
    // Handle duplicates separately with a warning toast
    if (errorCounts["duplicates"] > 0) {
      toast({
        title: "Duplicate images detected",
        variant: "warning",
        description: (
          <span className="text-xs">
            {errorCounts["duplicates"]} image{errorCounts["duplicates"] === 1 ? " was" : "s were"} already uploaded and {errorCounts["duplicates"] === 1 ? "has" : "have"} been skipped.
          </span>
        ),
      })
    }
    
    // Handle other errors with destructive toast (excluding duplicates)
    const otherErrorCount = errorCountSum - errorCounts["duplicates"]
    if (otherErrorCount > 0) {
      toast({
        title: "Image upload error",
        variant: "destructive",
        description: (
          <span className="flex flex-col text-xs">
            {errorCounts["file-too-large"] > 0 && (
              <span>
                {errorCounts["file-too-large"]} image
                {errorCounts["file-too-large"] === 1 ? " was" : "s were"} over 8000x8000px or 5MB
              </span>
            )}
            {errorCounts["file-too-small"] > 0 && (
              <span>
                {errorCounts["file-too-small"]} image
                {errorCounts["file-too-small"] === 1
                  ? " was under 400x400px"
                  : "s were under 400x400px"}
              </span>
            )}
            {errorCounts["file-not-supported"] > 0 && (
              <span>
                {errorCounts["file-not-supported"]} file
                {errorCounts["file-not-supported"] === 1
                  ? " was not supported"
                  : "s were not supported"}
              </span>
            )}
            {errorCounts["other"] > 0 && (
              <span>
                {errorCounts["other"]} file
                {errorCounts["other"] === 1
                  ? " was rejected for other reasons"
                  : "s were rejected for other reasons"}
              </span>
            )}
          </span>
        ),
      })
    }
  }

  const {
    getRootProps: getImageRootProps,
    getInputProps: getImageInputProps,
    isDragActive: isImageDragActive,
  } = useDropzone({
    onDrop: onImageDrop,
    accept: ACCEPTED_IMAGE_TYPES,
    maxSize: MAX_IMAGE_SIZE,
    multiple: true,
  })

  // Document drop handler
  const onDocumentDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    // Handle rejected files
    if (rejectedFiles.length > 0) {
      const rejectedFile = rejectedFiles[0]
      let errorMessage = "File rejected"

      if (rejectedFile.errors.some((e) => e.code === "file-too-large")) {
        errorMessage = `File too large. Maximum size is ${formatFileSize(MAX_DOCUMENT_SIZE)}.`
      } else if (rejectedFile.errors.some((e) => e.code === "file-invalid-type")) {
        errorMessage = "Invalid file type. Please upload PDF, TXT, or DOCX files."
      }

      toast({
        title: "Upload Error",
        description: errorMessage,
        variant: "destructive",
      })
      return
    }

    // Check if adding files would exceed the limit
    if (agentData.documents.length + acceptedFiles.length > MAX_DOCUMENT_COUNT) {
      toast({
        title: "Too many documents",
        description: `You can only upload up to ${MAX_DOCUMENT_COUNT} documents.`,
        variant: "destructive",
      })
      return
    }

    setIsDocumentUploading(true)

    try {
      // Track knowledge base file upload (using 'file_uploaded' event)
      acceptedFiles.forEach(file => {
        trackKnowledgeBaseUsage(
          'file_uploaded',
          'document',
          file.size,
          agentData.id
        )
      })

      const uploadResult = await uploadDocumentsToSupabase(acceptedFiles, agentData.id)
      if (uploadResult.error) {
        throw new Error(uploadResult.error)
      }

      if (uploadResult.data && uploadResult.data.length > 0) {
        // Update agent data
        setAgentData((prev) => ({
          ...prev,
          documents: [...prev.documents, ...uploadResult.data],
        }))

        // Track successful uploads
        uploadResult.data.forEach(doc => {
          trackKnowledgeBaseUsage(
            'file_uploaded',
            'document',
            doc.size || 0,
            agentData.id
          )
        })

        // First trigger document parsing, then summary generation
        const documentIds = uploadResult.data.map(doc => doc.id)
        
        console.log("Triggering document parsing for", documentIds.length, "documents")
        // Import the parsing function
        const { triggerDocumentParsing } = await import("@/mutations/agent/create/triggerDocumentParsing")
        await triggerDocumentParsing(documentIds)
        
        console.log("Triggering document summary generation")
        await triggerDocumentSummary(documentIds)

        toast({
          title: "Documents uploaded",
          description: `${uploadResult.data.length} document(s) uploaded successfully. Processing...`,
        })
      }
    } catch (error) {
      console.error("Error uploading documents:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload documents",
        variant: "destructive",
      })
    } finally {
      setIsDocumentUploading(false)
    }
  }

  const {
    getRootProps: getDocumentRootProps,
    getInputProps: getDocumentInputProps,
    isDragActive: isDocumentDragActive,
  } = useDropzone({
    onDrop: onDocumentDrop,
    accept: ACCEPTED_DOCUMENT_TYPES,
    maxSize: MAX_DOCUMENT_SIZE,
    multiple: true,
  })

  const handleDeleteImage = async () => {
    if (!imageToDelete) return

    setIsDeleting(true)
    const { error } = await deleteImageWithStorage(imageToDelete.id)

    if (!error) {
      // Track knowledge base file deletion
      trackKnowledgeBaseUsage(
        'file_deleted',
        'image',
        imageToDelete.size || 0,
        agentData.id
      )

      setAgentData((prev) => ({
        ...prev,
        images: prev.images.filter((img) => img.id !== imageToDelete.id),
      }))
      toast({
        title: "Image deleted",
        description: "The image has been removed from your agent's knowledge.",
      })
    } else {
      toast({
        title: "Error deleting image",
        description: "Please try again.",
        variant: "destructive",
      })
    }

    setIsDeleting(false)
    setDeleteDialogOpen(false)
    setImageToDelete(null)
  }

  const handleToggleCanUse = async (image: ImageUpload) => {
    const newCanUse = !image.canUse

    try {
      const response = await fetch("/api/agent/image/toggle-can-use", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageId: image.id,
          canUse: newCanUse,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update image status")
      }

      // Update local state
      setAgentData((prev) => ({
        ...prev,
        images: prev.images.map((img) =>
          img.id === image.id ? { ...img, canUse: newCanUse } : img,
        ),
      }))

      toast({
        title: newCanUse ? "Image enabled" : "Image marked as used",
        description: newCanUse
          ? "This image can now be used by your agent."
          : "This image has been marked as used.",
      })
    } catch (error) {
      toast({
        title: "Error updating image",
        description: "Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteDocument = async () => {
    if (!documentToDelete) return

    setIsDeletingDocument(true)
    const { error } = await deleteDocumentWithStorage(documentToDelete.id)

    if (!error) {
      // Track knowledge base file deletion
      trackKnowledgeBaseUsage(
        'file_deleted',
        'document',
        documentToDelete.size || 0,
        agentData.id
      )

      setAgentData((prev) => ({
        ...prev,
        documents: prev.documents.filter((doc) => doc.id !== documentToDelete.id),
      }))
      toast({
        title: "Document deleted",
        description: "The document has been removed from your agent's knowledge.",
      })
    } else {
      toast({
        title: "Error deleting document",
        description: "Please try again.",
        variant: "destructive",
      })
    }

    setIsDeletingDocument(false)
    setDeleteDocumentDialogOpen(false)
    setDocumentToDelete(null)
  }

  const handleToggleDocumentCanUse = async (document: DocumentUpload) => {
    const newCanUse = !document.canUse

    try {
      const response = await fetch("/api/agent/document/toggle-can-use", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: document.id,
          canUse: newCanUse,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update document status")
      }

      // Update local state
      setAgentData((prev) => ({
        ...prev,
        documents: prev.documents.map((doc) =>
          doc.id === document.id ? { ...doc, canUse: newCanUse } : doc,
        ),
      }))

      toast({
        title: newCanUse ? "Document enabled" : "Document marked as used",
        description: newCanUse
          ? "This document can now be used by your agent."
          : "This document has been marked as used.",
      })
    } catch (error) {
      toast({
        title: "Error updating document",
        description: "Please try again.",
        variant: "destructive",
      })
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
              {...getMemoryDocumentRootProps()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                isMemoryDocumentDragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50"
              }`}
            >
              <input {...getMemoryDocumentInputProps()} />
              <div className="flex flex-col items-center gap-2">
                <UploadIcon className="text-muted-foreground h-8 w-8" />
                <p className="text-muted-foreground text-sm">
                  {isMemoryDocumentDragActive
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

      {/* Knowledge Base Section - Images and Documents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Image Knowledge Base */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImagePlusIcon className="h-5 w-5" />
              Agent Image Knowledge
            </CardTitle>
            <CardDescription>
              Manage images your agent can use when creating posts. Images will be analyzed by AI.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">
                  {agentData.images.length} of {MAX_IMAGE_COUNT} images
                </span>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <InfoIcon className="text-muted-foreground size-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      Images must be between 400x400 and 8000x8000 pixels,<br />
                      and under 5MB in size.<br />
                      Supported formats: PNG, JPEG, JPG, WebP.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <div
                {...getImageRootProps()}
                className={`cursor-pointer rounded-lg border-2 border-dashed px-4 py-2 text-center transition-colors ${
                  isImageDragActive
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-primary/50"
                } ${isImageUploading ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <input
                  {...getImageInputProps()}
                  disabled={isImageUploading || agentData.images.length >= MAX_IMAGE_COUNT}
                />
                <div className="flex items-center gap-2">
                  {isImageUploading ? (
                    <Loader2Icon className="text-muted-foreground size-4 animate-spin" />
                  ) : (
                    <ImagePlusIcon className="text-muted-foreground size-4" />
                  )}
                  <p className="text-muted-foreground text-sm">
                    {isImageUploading ? "Uploading..." : isImageDragActive ? "Drop images here" : "Add images"}
                  </p>
                </div>
              </div>
            </div>

            <Separator />

            {agentData.images.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ImagePlusIcon className="text-muted-foreground mb-4 size-12" />
                <p className="text-muted-foreground mb-2">No images in knowledge base</p>
                <p className="text-muted-foreground text-sm">
                  Add images for your agent to use when creating posts
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {agentData.images.map((image) => {
                  return (
                    <ImageCard
                      key={image.id}
                      image={image}
                      onDelete={() => {
                        setImageToDelete(image)
                        setDeleteDialogOpen(true)
                      }}
                      onToggleCanUse={() => handleToggleCanUse(image)}
                    />
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Document Knowledge Base */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileTextIcon className="h-5 w-5" />
              Agent Document Knowledge
            </CardTitle>
            <CardDescription>
              Upload documents for your agent to reference. PDFs, TXT, and DOCX files will be parsed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">
                  {agentData.documents.length} of {MAX_DOCUMENT_COUNT} documents
                </span>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <InfoIcon className="text-muted-foreground size-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      Documents must be under 250MB in size.<br />
                      Supported formats: PDF, TXT, DOCX.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              <div
                {...getDocumentRootProps()}
                className={`cursor-pointer rounded-lg border-2 border-dashed px-4 py-2 text-center transition-colors ${
                  isDocumentDragActive
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-primary/50"
                } ${isDocumentUploading ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <input
                  {...getDocumentInputProps()}
                  disabled={isDocumentUploading || agentData.documents.length >= MAX_DOCUMENT_COUNT}
                />
                <div className="flex items-center gap-2">
                  {isDocumentUploading ? (
                    <Loader2Icon className="text-muted-foreground size-4 animate-spin" />
                  ) : (
                    <FileTextIcon className="text-muted-foreground size-4" />
                  )}
                  <p className="text-muted-foreground text-sm">
                    {isDocumentUploading ? "Uploading..." : isDocumentDragActive ? "Drop documents here" : "Add documents"}
                  </p>
                </div>
              </div>
            </div>

            <Separator />

            {agentData.documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileTextIcon className="text-muted-foreground mb-4 size-12" />
                <p className="text-muted-foreground mb-2">No documents in knowledge base</p>
                <p className="text-muted-foreground text-sm">
                  Add documents for your agent to reference and learn from
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {agentData.documents.map((document) => {
                  return (
                    <DocumentCard
                      key={document.id}
                      document={document}
                      onDelete={() => {
                        setDocumentToDelete(document)
                        setDeleteDocumentDialogOpen(true)
                      }}
                      onToggleCanUse={() => handleToggleDocumentCanUse(document)}
                    />
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Image</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{imageToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteImage} loading={isDeleting}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDocumentDialogOpen} onOpenChange={setDeleteDocumentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{documentToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDocumentDialogOpen(false)}
              disabled={isDeletingDocument}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteDocument} loading={isDeletingDocument}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

interface ImageCardProps {
  image: ImageUpload
  onDelete: () => void
  onToggleCanUse: () => void
}

const ImageCard = ({ image, onDelete, onToggleCanUse }: ImageCardProps) => {
  const [fileName, fileExtension] = formatFileName(image.name, 20)

  if (!image.signedUrl) {
    return <p>loading</p>
  }

  const isUsed = image.canUse === false

  return (
    <div
      className={`group bg-card relative flex flex-col overflow-hidden rounded-lg border ${isUsed ? "opacity-60" : ""}`}
    >
      <div className="relative aspect-video overflow-hidden">
        <img src={image.signedUrl} alt={image.name} className="size-full object-cover" />
        {isUsed && (
          <div className="bg-background/90 absolute top-2 right-2 rounded border px-2 py-1 text-xs font-medium backdrop-blur-sm">
            Used
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

        {/* Action buttons overlay */}
        <div className="absolute inset-0 flex items-end justify-center gap-2 pb-6 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <a href={image.signedUrl} target="_blank" rel="noopener noreferrer" className="">
            <Button variant="outline" size="sm" hoverArrow>
              View
            </Button>
          </a>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            Remove
            <XIcon className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1 p-2">
        <p className="text-foreground line-clamp-1 text-xs font-medium" title={image.name}>
          {fileName}
        </p>
        <div className="text-muted-foreground flex items-center justify-between text-xs">
          <span>{formatFileSize(image.size)}</span>
          <span>.{fileExtension?.toUpperCase()}</span>
        </div>
        {image.ai_summary ? (
          <div className="mt-1 flex items-center justify-between">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1">
                    <div className="bg-success-background border-success-border size-2 rounded-full border" />
                    <span className="text-muted-foreground text-xs">AI analyzed</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  This image has been analyzed by AI<br />
                  and can be understood by your agent.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {isUsed && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleCanUse()
                      }}
                      className="text-muted-foreground hover:text-foreground h-auto px-1.5 py-0.5 text-xs"
                    >
                      Used
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    This image has been used in a post.<br />
                    Click to reset and allow reuse.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="mt-1 flex items-center gap-1">
                  <div className="bg-muted size-2 rounded-full border" />
                  <span className="text-muted-foreground text-xs">Analyzing...</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                This image is currently being analyzed<br />
                and will be ready soon.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  )
}

interface DocumentCardProps {
  document: DocumentUpload
  onDelete: () => void
  onToggleCanUse: () => void
}

const DocumentCard = ({ document, onDelete, onToggleCanUse }: DocumentCardProps) => {
  const [fileName, fileExtension] = formatFileName(document.name, 30)
  const isUsed = document.canUse === false

  const getDocumentIcon = () => {
    switch (document.mimeType) {
      case "application/pdf":
        return "📄"
      case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        return "📝"
      case "text/plain":
        return "📃"
      default:
        return "📄"
    }
  }

  const getStatusInfo = () => {
    if (document.parseError) {
      return {
        color: "text-destructive",
        bgColor: "bg-destructive/10 border-destructive/20",
        text: "Parse Error",
        tooltip: `Failed to parse document: ${document.parseError}`,
      }
    } else if (document.isParsed && document.ai_summary) {
      return {
        color: "text-success",
        bgColor: "bg-success-background border-success-border",
        text: "AI Analyzed",
        tooltip: "This document has been parsed and analyzed by AI.",
      }
    } else if (document.isParsed) {
      return {
        color: "text-warning",
        bgColor: "bg-warning/10 border-warning/20",
        text: "Parsed",
        tooltip: "Document has been parsed but not yet analyzed by AI.",
      }
    } else {
      return {
        color: "text-muted-foreground",
        bgColor: "bg-muted/30 border-muted",
        text: "Parsing...",
        tooltip: "Document is currently being parsed.",
      }
    }
  }

  const status = getStatusInfo()

  return (
    <div
      className={`group bg-card flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent/5 ${
        isUsed ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="text-2xl flex-shrink-0">{getDocumentIcon()}</div>
        
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-foreground line-clamp-1 text-sm font-medium" title={document.name}>
              {fileName}
            </p>
            {fileExtension && (
              <span className="text-muted-foreground flex-shrink-0 text-xs font-mono">
                .{fileExtension.toUpperCase()}
              </span>
            )}
            {isUsed && (
              <span className="bg-muted text-muted-foreground flex-shrink-0 rounded px-1.5 py-0.5 text-xs">
                Used
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 mt-1">
            <span className="text-muted-foreground text-xs">
              {formatFileSize(document.size)}
            </span>
            
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`flex items-center gap-1 rounded-full px-2 py-1 ${status.bgColor}`}>
                    <div className={`size-1.5 rounded-full ${status.bgColor.replace('/10', '').replace('/20', '')}`} />
                    <span className={`text-xs ${status.color}`}>
                      {status.text}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  {status.tooltip}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
        {isUsed && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onToggleCanUse}
                  className="text-muted-foreground hover:text-foreground h-8 px-2"
                >
                  Reset
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                This document has been used.<br />
                Click to reset and allow reuse.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive h-8 w-8 p-0"
        >
          <XIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}
