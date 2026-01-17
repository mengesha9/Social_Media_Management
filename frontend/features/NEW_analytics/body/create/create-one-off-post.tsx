"use client"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import DialogUpgradeAccount from "@/features/dialogs/dialog-upgrade-account"
import { trackFeatureUsed } from "@/lib/posthog-events"
import { trackFeatureDiscovery } from "@/lib/posthog-product-events"
import { addMediaLibraryToAgent } from "@/mutations/agent/create/addMediaLibraryToAgent"
import { createPost } from "@/mutations/agent/create/createPost"
import { createOneOffPostSchema } from "@/schemas/create/upload-schema"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { RedditAgentSettings } from "@squib/db"
import {
  BookOpenIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
  Info,
  Sparkles,
  VideoIcon,
  XIcon,
} from "lucide-react"
import React, { useState } from "react"
import { FileRejection, useDropzone } from "react-dropzone"
import { useForm } from "react-hook-form"
import z from "zod"
import { useAgentAnalytics } from "../../analytics-provider"
import MediaLibraryPopover from "../timeline/feed/media-library-popover"
import CreateOneOffSubmitDialog from "./create-one-off-submit-dialog"
import { uploadImagesToSupabase } from "./create-one-off-utils"
import GetFromKnowledgeDialog from "./get-from-knowledge-dialog"

// Image upload constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGE_COUNT = 2
const ACCEPTED_IMAGE_TYPES_TWITTER = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
}
const ACCEPTED_IMAGE_TYPES_LINKEDIN = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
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

type ManualGroundingConfig = {
  enabled: boolean
  mode: "loose" | "strict"
}

export default function CreateOneOffPost() {
  const { agentData, refreshActions } = useAgentAnalytics()
  const { agentStatus, user } = useAgentStatus()

  // Check agency permissions
  const userRole = user.agencyRole?.role
  const isAgencyAgent = !!agentData.agencyBucketId
  const isUserInBucket = agentData.agencyBucket?.users?.some((u) => u.userId === user.id) ?? false

  // Determine if user has permission to create posts
  let hasAgencyPermission = true
  let agencyPermissionReason = ""

  if (isAgencyAgent) {
    if (!userRole) {
      hasAgencyPermission = false
      agencyPermissionReason = "You do not have permission to access this agent"
    } else if (userRole === "viewer") {
      hasAgencyPermission = false
      agencyPermissionReason = "Viewers cannot create posts"
    } else if (userRole !== "owner" && !isUserInBucket) {
      hasAgencyPermission = false
      agencyPermissionReason = "You must be a member of this bucket to create posts"
    }
  }

  // Get target subreddits for Reddit agents
  const targetSubreddits =
    agentData?.client === "reddit"
      ? (agentData.settings?.settings as RedditAgentSettings)?.targetSubreddits || []
      : []

  const form = useForm<z.infer<typeof createOneOffPostSchema>>({
    resolver: zodResolver(createOneOffPostSchema as any),
    defaultValues: {
      text: "",
      images: [],
      subreddit: agentData?.client === "reddit" ? "auto" : undefined,
    },
  })
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)
  const [openValue, setOpenValue] = useState<string[]>([])
  const [generateVariations, setGenerateVariations] = useState(true) // Default to ON per PRD
  const [mediaUsage, setMediaUsage] = useState<"attach" | "analyze" | "both">("both")
  const [generateAIImages, setGenerateAIImages] = useState(false)
  const [aiImageCount, setAiImageCount] = useState<1 | 2 | 3>(1)
  const [aiImageModel, setAiImageModel] = useState<
    "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell"
  >("flux-pro")
  const [useCustomPrompt, setUseCustomPrompt] = useState(false)
  const [customImagePrompt, setCustomImagePrompt] = useState("")
  const [videos, setVideos] = useState<any[]>([])

  const supportsKnowledgeGrounding =
    agentData?.client === "twitter" || agentData?.client === "linkedin"

  const settingsWithKnowledge = agentData?.settings?.settings as
    | {
        knowledgeGrounding?: {
          auto?: ManualGroundingConfig
          manual?: ManualGroundingConfig
        }
      }
    | undefined

  const manualGroundingDefaults = React.useMemo<ManualGroundingConfig>(() => {
    if (!supportsKnowledgeGrounding) {
      return {
        enabled: false,
        mode: "loose",
      }
    }

    const manualConfig = settingsWithKnowledge?.knowledgeGrounding?.manual
    return {
      enabled: manualConfig?.enabled ?? true,
      mode: manualConfig?.mode ?? "loose",
    }
  }, [supportsKnowledgeGrounding, settingsWithKnowledge])

  const [useKnowledgeGrounding, setUseKnowledgeGrounding] = useState<boolean>(
    supportsKnowledgeGrounding ? manualGroundingDefaults.enabled : false,
  )
  const [knowledgeGroundingMode, setKnowledgeGroundingMode] = useState<"loose" | "strict">(
    supportsKnowledgeGrounding ? manualGroundingDefaults.mode : "loose",
  )

  // Additional context state
  const [showAdditionalContext, setShowAdditionalContext] = useState(false)
  const [additionalContext, setAdditionalContext] = useState("")
  const [rememberContext, setRememberContext] = useState(false)
  const [contextDuration, setContextDuration] = useState<number>(7)
  const [existingContext, setExistingContext] = useState<{
    text: string
    expiresAt: string
  } | null>(null)

  // URL context state
  const [detectedUrl, setDetectedUrl] = useState<string | null>(null)
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [manualUrl, setManualUrl] = useState("")
  const [isParsingUrl, setIsParsingUrl] = useState(false)
  const [parsedUrlContent, setParsedUrlContent] = useState<{
    title: string
    content: string
    url: string
  } | null>(null)

  // Detect URLs in the text field
  const detectUrlInText = (text: string): string | null => {
    const urlRegex = /(https?:\/\/[^\s]+)/g
    const matches = text.match(urlRegex)
    return matches ? matches[0] : null
  }

  // Watch for URLs in the text field
  const textValue = form.watch("text")
  React.useEffect(() => {
    const url = detectUrlInText(textValue)
    if (url && url !== parsedUrlContent?.url) {
      setDetectedUrl(url)
    } else if (!url) {
      setDetectedUrl(null)
    }
  }, [textValue, parsedUrlContent?.url])

  const hasInitialisedKnowledgeGrounding = React.useRef(false)

  React.useEffect(() => {
    if (!supportsKnowledgeGrounding || hasInitialisedKnowledgeGrounding.current) return
    setUseKnowledgeGrounding(manualGroundingDefaults.enabled)
    setKnowledgeGroundingMode(manualGroundingDefaults.mode)
    hasInitialisedKnowledgeGrounding.current = true
  }, [supportsKnowledgeGrounding, manualGroundingDefaults.enabled, manualGroundingDefaults.mode])

  React.useEffect(() => {
    if (!supportsKnowledgeGrounding) return
    if (knowledgeGroundingMode === "strict" && !useKnowledgeGrounding) {
      setUseKnowledgeGrounding(true)
    }
  }, [supportsKnowledgeGrounding, knowledgeGroundingMode, useKnowledgeGrounding])

  // Fetch existing ephemeral context
  React.useEffect(() => {
    const fetchExistingContext = async () => {
      if (!agentData?.characterId) return
      try {
        const response = await fetch(
          `/api/agent/characters/${agentData.characterId}/ephemeral-context`,
        )
        if (response.ok) {
          const data = await response.json()
          if (data.context) {
            setExistingContext(data.context)
          }
        }
      } catch (error) {
        console.error("Failed to fetch existing context:", error)
      }
    }
    fetchExistingContext()
  }, [agentData?.characterId])

  // Get the appropriate accepted image types based on client
  const acceptedImageTypes =
    agentData?.client === "linkedin" ? ACCEPTED_IMAGE_TYPES_LINKEDIN : ACCEPTED_IMAGE_TYPES_TWITTER

  // Track feature discovery when component mounts
  React.useEffect(() => {
    if (agentData?.id) {
      trackFeatureDiscovery("custom_personality", "discovered", agentData.id)
    }
  }, [agentData?.id])

  const isRunning =
    agentStatus?.find((agent) => agent.id === agentData.id)?.status === "running" || false

  // Disable the form if user doesn't have agency permission
  const isFormDisabled = isSubmitting || !hasAgencyPermission
  const canSubmit = isRunning && hasAgencyPermission

  const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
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

    const images = form.getValues("images")

    if (acceptedFiles.length > 0) {
      if (images.length + acceptedFiles.length > MAX_IMAGE_COUNT) {
        toast({
          title: "Too many images",
          description: `You can only add up to ${MAX_IMAGE_COUNT} images`,
          variant: "destructive",
        })
        return
      }

      const newImages = acceptedFiles.filter(
        (file) => !images.some((f) => f.name === file.name && f.size === file.size),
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
            toast({
              title: "Error loading image",
              description: "Please try again with a different image.",
              variant: "destructive",
            })
            errorCounts["other"]++
            resolve(null)
          }
        })
      const checkedImages = await Promise.all(newImages.map((file) => checkImageDimensions(file)))

      const validImages = checkedImages.filter((img): img is File => !!img)
      form.setValue("images", [...form.getValues("images"), ...validImages])

      // Disable AI image generation when user uploads custom images
      if (validImages.length > 0) {
        setGenerateAIImages(false)
      }
    }

    const errorCountSum = Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0)

    if (errorCountSum > 0) {
      toast({
        title: `${errorCountSum} file${errorCountSum === 1 ? " was" : "s were"} rejected`,
        description: (
          <span className="flex flex-col gap-1">
            {errorCounts["file-too-large"] > 0 && (
              <span>
                {errorCounts["file-too-large"]} file
                {errorCounts["file-too-large"] === 1 ? " exceeds" : "s exceed"} the{" "}
                {(MAX_IMAGE_SIZE / 1024 / 1024).toFixed(0)}MB size limit or 8000x8000 dimension
                limit
              </span>
            )}
            {errorCounts["file-too-small"] > 0 && (
              <span>
                {errorCounts["file-too-small"]} file
                {errorCounts["file-too-small"] === 1 ? " is" : "s are"} below the minimum dimension
                of 400x400
              </span>
            )}
            {errorCounts["file-not-supported"] > 0 && (
              <span>
                {errorCounts["file-not-supported"]} file
                {errorCounts["file-not-supported"] === 1 ? " has" : "s have"} an unsupported format
              </span>
            )}
            {errorCounts["duplicates"] > 0 && (
              <span>
                {errorCounts["duplicates"]} duplicate file
                {errorCounts["duplicates"] === 1 ? " was" : "s were"} already added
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

  const handleParseUrl = async (url?: string) => {
    const urlToParse = url || detectedUrl
    if (!urlToParse) {
      toast({
        title: "No URL detected",
        description: "Please include a URL in your post instructions",
        variant: "destructive",
      })
      return
    }

    // Basic URL validation
    try {
      new URL(urlToParse)
    } catch {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid URL",
        variant: "destructive",
      })
      return
    }

    setIsParsingUrl(true)

    try {
      const response = await fetch("/api/parse-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToParse }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to parse URL")
      }

      const data = await response.json()
      setParsedUrlContent({
        title: data.title,
        content: data.content,
        url: urlToParse,
      })

      toast({
        title: "Article loaded successfully",
        description: `Using "${data.title}" as context`,
      })
    } catch (error) {
      toast({
        title: "Couldn't load article",
        description: error instanceof Error ? error.message : "Failed to load article content",
        variant: "destructive",
      })
    } finally {
      setIsParsingUrl(false)
    }
  }

  const handleSubmit = () => {
    // Check if agent is engagement_only - posting is restricted
    if (agentData?.type === "engagement_only") {
      setShowUpgradeDialog(true)
      return
    }

    // Only proceed if text is not empty
    const text = form.getValues("text").trim()
    if (!text) {
      return
    }
    setIsDialogOpen(true)
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptedImageTypes,
    maxSize: MAX_IMAGE_SIZE,
    multiple: true,
  })

  const handleUpload = async () => {
    setIsSubmitting(true)

    // Save additional context if requested
    const formValues = form.getValues()
    const contextToSave = additionalContext.trim()

    if (rememberContext && contextToSave && agentData?.characterId) {
      try {
        await fetch(`/api/agent/characters/${agentData.characterId}/ephemeral-context`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: contextToSave,
            durationDays: contextDuration,
          }),
        })
        // Update existing context state
        setExistingContext({
          text: contextToSave,
          expiresAt: new Date(Date.now() + contextDuration * 24 * 60 * 60 * 1000).toISOString(),
        })
      } catch (error) {
        toast({
          title: "Failed to save context",
          description: "The post will still be created, but context won't persist.",
          variant: "default",
        })
      }
    }

    // add images to our supabase
    let uploadedImages: any[] = []

    if (formValues.images.length !== 0) {
      const { data, error } = await uploadImagesToSupabase(formValues.images, agentData.id)
      if (!data || error) {
        toast({
          title: "Error uploading images",
          description: "Please try again.",
          variant: "destructive",
        })
        setIsSubmitting(false)
        return
      }
      uploadedImages = data
      form.setValue("images", data)
    }

    // Determine which images to pass based on media usage
    const imagesToPass = mediaUsage === "analyze" ? [] : uploadedImages
    const shouldAnalyze = mediaUsage === "analyze" || mediaUsage === "both"

    // Extract video IDs - videos are always attached (not analyzed)
    const videoIds = videos.map((video) => video.id)

    // If user uploaded custom images or videos, don't generate AI images
    const shouldGenerateAIImages =
      uploadedImages.length > 0 || videos.length > 0 ? false : generateAIImages

    // Prepare URL context if available
    const urlContext = parsedUrlContent
      ? `Article: "${parsedUrlContent.title}" (${parsedUrlContent.url})\n\n${parsedUrlContent.content}`
      : undefined

    // now start the job to create the post
    const { data: createData, error: createError } = await createPost(
      { ...formValues, images: imagesToPass },
      agentData.id,
      generateVariations,
      shouldAnalyze,
      shouldGenerateAIImages,
      aiImageCount,
      aiImageModel === "gpt-image-1" ? "gpt-image-1" : "dall-e-3",
      useCustomPrompt ? customImagePrompt : "",
      useKnowledgeGrounding,
      knowledgeGroundingMode,
      additionalContext.trim() || undefined, // Pass additional context as ephemeral context
      urlContext, // Pass URL context
      videoIds, // Pass video IDs
    )
    if (createError || !createData) {
      toast({
        title: "Error creating post",
        description: "Please try again later.",
        variant: "destructive",
      })
    } else {
      // Track successful manual content creation
      trackFeatureUsed("manual_content_creation", {
        agent_id: agentData.id,
        has_images: formValues.images.length > 0,
        text_length: formValues.text.length,
      })
      toast({
        title: "Post generation started",
        description:
          "Your AI persona is now crafting your post. This typically takes 2-3 minutes, after which it will appear in your feed.",
      })
      // Wait a bit for the action to be created in the database, then refresh
      // This ensures we catch the action even if realtime insert is delayed
      setTimeout(async () => {
        await refreshActions()
      }, 2000) // 2 second delay to allow action creation
      form.reset()
      setVideos([]) // Reset videos
      if (supportsKnowledgeGrounding) {
        setUseKnowledgeGrounding(manualGroundingDefaults.enabled)
        setKnowledgeGroundingMode(manualGroundingDefaults.mode)
      }
      // Reset additional context state unless it was saved
      if (!rememberContext) {
        setAdditionalContext("")
        setRememberContext(false)
        setContextDuration(7)
      }
      // Reset URL context
      setParsedUrlContent(null)
      setShowUrlInput(false)
    }
    setIsSubmitting(false)
    setIsDialogOpen(false)
  }

  return (
    <div className="w-full">
      <Accordion type="multiple" value={openValue} onValueChange={setOpenValue}>
        <AccordionItem value="create-post" className="rounded-lg border">
          <AccordionTrigger className="group hover:bg-muted/50 rounded-t-lg px-2 hover:no-underline md:px-4">
            <div className="flex w-full items-center justify-between">
              <div className="flex flex-col items-start">
                <h2 className="text-lg font-semibold">Create a post</h2>
                <p className="text-muted-foreground text-sm">
                  Tell your persona what to post about
                </p>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="border-t px-2 pb-4 md:px-4">
            <Alert className="border-info bg-info/5 mt-4 mb-4">
              <Info className="text-info size-4" />
              <AlertDescription className="text-sm">
                <span className="font-medium">How it works:</span> Your AI persona will craft a
                unique post based on your instructions. Include any temporary context (events,
                launches, travel) and the AI will naturally incorporate it. This typically takes 2-3
                minutes, after which the post will automatically appear in your feed.
              </AlertDescription>
            </Alert>
            {!hasAgencyPermission && (
              <div className="bg-muted/50 text-muted-foreground mb-4 rounded-md p-3 text-sm">
                {agencyPermissionReason}
              </div>
            )}
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="flex flex-col gap-4 md:gap-6"
              >
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem className="w-full">
                      <FormLabel className="mt-2 flex items-center gap-2">
                        <Sparkles className="text-primary size-4" />
                        Post Instructions
                      </FormLabel>
                      <FormControl className="w-full">
                        <TextareaWithLimit
                          className="min-h-[120px] w-full resize-none"
                          maxLength={1000}
                          placeholder="Example: Share insights about the latest tech trends, or discuss your thoughts on productivity... (Paste a URL to use as context)"
                          disabled={isFormDisabled}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />

                      {/* Auto-detected URL */}
                      {detectedUrl && !parsedUrlContent && (
                        <div className="bg-muted/50 flex items-center justify-between gap-2 rounded-md border p-2">
                          <div className="flex items-center gap-2">
                            <Info className="text-primary size-4 shrink-0" />
                            <span className="text-sm">
                              Article link detected - use it as context?
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => handleParseUrl()}
                            loading={isParsingUrl}
                          >
                            Use Article
                          </Button>
                        </div>
                      )}

                      {/* Parsed content preview */}
                      {parsedUrlContent && (
                        <div className="bg-muted/50 border-border flex items-start gap-3 rounded-md border p-3 text-sm">
                          <div className="bg-muted rounded p-1.5">
                            <BookOpenIcon className="text-foreground size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-muted-foreground text-xs font-medium">
                              Article Context Added
                            </p>
                            <p className="text-foreground mt-0.5 truncate text-sm font-semibold">
                              {parsedUrlContent.title}
                            </p>
                            <p className="text-muted-foreground mt-1 text-xs">
                              {parsedUrlContent.content.length.toLocaleString()} characters • Will
                              be used as context
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={() => setParsedUrlContent(null)}
                          >
                            <XIcon className="size-3.5" />
                          </Button>
                        </div>
                      )}
                    </FormItem>
                  )}
                />

                {/* URL Input Section */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="showUrlInput"
                      checked={showUrlInput}
                      onCheckedChange={(checked) => {
                        setShowUrlInput(checked as boolean)
                        if (!checked) {
                          setParsedUrlContent(null)
                        }
                      }}
                      disabled={isFormDisabled}
                    />
                    <label
                      htmlFor="showUrlInput"
                      className="cursor-pointer text-sm leading-none font-medium"
                    >
                      Manually add article URL
                    </label>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="text-muted-foreground size-3.5 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p className="text-xs">
                          Or just paste a URL directly in the Post Instructions field above for
                          automatic detection
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {showUrlInput && (
                    <div className="border-border/50 bg-muted/30 flex flex-col gap-3 rounded-lg border p-4">
                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium">Article URL</label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            placeholder="https://example.com/article"
                            value={manualUrl}
                            onChange={(e) => setManualUrl(e.target.value)}
                            disabled={isFormDisabled}
                            className="bg-background border-input focus:ring-ring flex-1 rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                          />
                          <Button
                            type="button"
                            onClick={() => handleParseUrl(manualUrl)}
                            disabled={!manualUrl.trim() || isParsingUrl || isFormDisabled}
                            loading={isParsingUrl}
                            variant="secondary"
                          >
                            Load Article
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Additional Context Section */}
                <div className="flex flex-col gap-3">
                  {/* Checkbox to show/hide additional context */}
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="showAdditionalContext"
                      checked={showAdditionalContext}
                      onCheckedChange={(checked) => setShowAdditionalContext(checked as boolean)}
                      disabled={isFormDisabled}
                    />
                    <label
                      htmlFor="showAdditionalContext"
                      className="cursor-pointer text-sm leading-none font-medium"
                    >
                      Add additional context (optional)
                    </label>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="text-muted-foreground size-3.5 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p className="text-xs">
                          Add temporary context like "speaking at a conference next week" or "just
                          launched our new product". This helps the AI create more relevant posts
                          without changing your core persona.
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Additional Context Field (shown when checkbox is checked) */}
                  {showAdditionalContext && (
                    <div className="border-border/50 bg-muted/30 flex flex-col gap-3 rounded-lg border p-4">
                      {existingContext && (
                        <div className="bg-primary/10 flex items-start gap-2 rounded-md p-3 text-sm">
                          <Info className="text-primary mt-0.5 size-4 shrink-0" />
                          <div className="flex-1">
                            <p className="text-primary font-medium">Active Context</p>
                            <p className="text-muted-foreground mt-1 text-xs">
                              "{existingContext.text.substring(0, 80)}
                              {existingContext.text.length > 80 ? "..." : ""}"
                            </p>
                            <p className="text-muted-foreground mt-1 text-xs">
                              Expires: {new Date(existingContext.expiresAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium">Additional Context</label>
                        <Textarea
                          placeholder="Example: Speaking at a tech conference next week, or: Just launched our new AI-powered analytics tool"
                          value={additionalContext}
                          onChange={(e) => setAdditionalContext(e.target.value)}
                          className="min-h-[80px] resize-none"
                        />
                        <p className="text-muted-foreground text-xs">
                          This context will be explicitly mentioned in your generated post.
                        </p>
                      </div>

                      <Separator />

                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="rememberContext"
                          checked={rememberContext}
                          onCheckedChange={(checked) => setRememberContext(checked as boolean)}
                        />
                        <label
                          htmlFor="rememberContext"
                          className="cursor-pointer text-sm leading-none font-medium"
                        >
                          Remember this context for future posts
                        </label>
                      </div>

                      {rememberContext && (
                        <div className="flex flex-col gap-2 pl-6">
                          <label className="text-muted-foreground text-sm">Duration</label>
                          <Select
                            value={contextDuration.toString()}
                            onValueChange={(value) => setContextDuration(parseInt(value))}
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1">1 day</SelectItem>
                              <SelectItem value="3">3 days</SelectItem>
                              <SelectItem value="7">7 days</SelectItem>
                              <SelectItem value="14">14 days</SelectItem>
                              <SelectItem value="30">30 days</SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-muted-foreground text-xs">
                            This context will be used for all posts during this period.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {agentData?.client === "reddit" && targetSubreddits.length > 0 && (
                  <FormField
                    control={form.control}
                    name="subreddit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Target Subreddit</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "auto"}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select subreddit" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="auto">
                              <span className="flex items-center gap-2">
                                <Sparkles className="size-4" />
                                AI Auto-Select (based on content)
                              </span>
                            </SelectItem>
                            {targetSubreddits.map((subreddit) => (
                              <SelectItem key={subreddit} value={subreddit}>
                                r/{subreddit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                {agentData?.client !== "reddit" && (
                  <FormField
                    control={form.control}
                    name="images"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">
                          Attachments (Optional)
                        </FormLabel>
                        <div className="flex flex-col gap-4 md:grid md:grid-cols-3 md:gap-2">
                          <div className="flex flex-col gap-1">
                            <FormControl className="grow">
                              <div
                                {...getRootProps()}
                                className={`flex min-h-[120px] grow cursor-pointer items-center rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                                  isDragActive
                                    ? "border-primary bg-primary/5"
                                    : "border-muted-foreground/25 hover:border-primary/50"
                                }`}
                              >
                                <input {...getInputProps()} />
                                <div className="flex w-full flex-col items-center gap-2">
                                  <ImagePlusIcon className="text-muted-foreground size-6" />
                                  <p className="text-muted-foreground text-center text-sm">
                                    {isDragActive
                                      ? "Drop the images here"
                                      : "Add images to your post"}
                                  </p>
                                  <p className="text-muted-foreground text-center text-xs">
                                    Accepted formats:{" "}
                                    {agentData?.client === "linkedin"
                                      ? "PNG, JPEG"
                                      : "PNG, JPEG, GIF, WebP"}{" "}
                                    (max {(MAX_IMAGE_SIZE / 1024 / 1024).toFixed(0)}MB)
                                  </p>
                                </div>
                              </div>
                            </FormControl>
                            <div className="flex flex-col gap-2">
                              <MediaLibraryPopover
                                onMediaSelect={async (selectedMedia) => {
                                  // Add selected media to agent's knowledge base first
                                  const mediaItems = selectedMedia.map((media) => ({
                                    name: media.name,
                                    path: media.path,
                                    size: media.size,
                                  }))

                                  const { data, error } = await addMediaLibraryToAgent(
                                    mediaItems,
                                    agentData.id,
                                  )

                                  if (error || !data) {
                                    toast({
                                      title: "Error",
                                      description:
                                        error || "Failed to add media to agent knowledge base",
                                      variant: "destructive",
                                    })
                                    return
                                  }

                                  // Add to form with the image_uploads IDs and signed URLs
                                  const currentImages = field.value ?? []
                                  const newImages = data.map((item) => ({
                                    id: item.id,
                                    name: item.name,
                                    size: item.size,
                                    path: item.path,
                                    signedUrl: item.signedUrl,
                                  }))
                                  field.onChange([...currentImages, ...newImages])
                                  // Disable AI image generation when user selects from media library
                                  setGenerateAIImages(false)
                                }}
                                trigger={
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="w-full gap-2 text-sm"
                                  >
                                    <ImagePlusIcon className="size-4" />
                                    Select from Media Library
                                  </Button>
                                }
                              />
                              <GetFromKnowledgeDialog
                                selectedImages={field.value?.map((image) => image.name) ?? []}
                                addImage={(image) => {
                                  field.onChange([...(field.value ?? []), image])
                                  // Disable AI image generation when user selects from knowledge base
                                  setGenerateAIImages(false)
                                }}
                                addVideo={(video) => {
                                  setVideos((prev) => {
                                    // Check if video already exists
                                    if (prev.some((v) => v.id === video.id)) {
                                      return prev
                                    }
                                    return [...prev, video]
                                  })
                                  // Disable AI image generation when user selects video
                                  setGenerateAIImages(false)
                                }}
                              />
                            </div>
                          </div>
                          <div className="flex flex-col gap-2 md:contents">
                            {/* Show images */}
                            {[0, 1].map((slotIdx) => {
                              if (field.value?.[slotIdx]) {
                                const image = field.value?.[slotIdx]
                                const fileName = image.name
                                const fileSize = image.size
                                const url =
                                  image instanceof File
                                    ? URL.createObjectURL(image)
                                    : image.signedUrl!
                                return (
                                  <FilePreview
                                    key={`image_${fileName}_${slotIdx}`}
                                    name={fileName}
                                    filePath={url}
                                    fileSize={formatFileSize(fileSize)}
                                    onRemove={async () => {
                                      const updatedImages =
                                        field.value?.filter((_, i) => i !== slotIdx) ?? []
                                      field.onChange(updatedImages)
                                    }}
                                  />
                                )
                              } else {
                                return (
                                  <div
                                    key={`placeholder_${slotIdx}`}
                                    className="border-muted-foreground/25 flex min-h-[100px] w-full flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center opacity-60 md:min-w-[80px]"
                                    aria-disabled="true"
                                  ></div>
                                )
                              }
                            })}
                            {/* Show videos */}
                            {videos.map((video, videoIdx) => {
                              if (!video.signedUrl) return null
                              return (
                                <VideoPreview
                                  key={`video_${video.id}_${videoIdx}`}
                                  name={video.name}
                                  filePath={video.signedUrl}
                                  fileSize={formatFileSize(video.size)}
                                  onRemove={async () => {
                                    setVideos((prev) => prev.filter((_, i) => i !== videoIdx))
                                  }}
                                />
                              )
                            })}
                          </div>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Media Usage Options - Only show when images or videos are present */}
                {agentData?.client !== "reddit" &&
                  (form.watch("images").length > 0 || videos.length > 0) && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <ImagePlusIcon className="size-4" />
                        <Label className="text-sm font-medium">How should we use your media?</Label>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Info className="text-muted-foreground h-4 w-4" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              Your agent can 1&#41; analyze your images and use it as context for
                              the post generation, 2&#41; simply attach your images to the post, or
                              3&#41; do both
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                      <RadioGroup
                        value={mediaUsage}
                        onValueChange={(value) =>
                          setMediaUsage(value as "attach" | "analyze" | "both")
                        }
                        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                      >
                        <label
                          htmlFor="attach"
                          className={`hover:bg-muted/50 flex min-h-10 cursor-pointer items-center space-x-3 rounded-lg border p-4 transition-colors ${
                            mediaUsage === "attach" ? "border-primary bg-primary/5" : ""
                          }`}
                        >
                          <RadioGroupItem
                            value="attach"
                            id="attach"
                            checked={mediaUsage === "attach"}
                          />
                          <div className="flex-1">
                            <div className="text-sm font-medium">Attach to post</div>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                              Include with post
                            </p>
                          </div>
                        </label>

                        <label
                          htmlFor="analyze"
                          className={`hover:bg-muted/50 flex min-h-10 cursor-pointer items-center space-x-3 rounded-lg border p-4 transition-colors ${
                            mediaUsage === "analyze" ? "border-primary bg-primary/5" : ""
                          }`}
                        >
                          <RadioGroupItem
                            value="analyze"
                            id="analyze"
                            checked={mediaUsage === "analyze"}
                          />
                          <div className="flex-1">
                            <div className="text-sm font-medium">Analyze for context</div>
                            <p className="text-muted-foreground mt-0.5 text-xs">Use as context</p>
                          </div>
                        </label>

                        <label
                          htmlFor="both"
                          className={`hover:bg-muted/50 flex min-h-10 cursor-pointer items-center space-x-3 rounded-lg border p-4 transition-colors ${
                            mediaUsage === "both" ? "border-primary bg-primary/5" : ""
                          }`}
                        >
                          <RadioGroupItem value="both" id="both" checked={mediaUsage === "both"} />
                          <div className="flex-1">
                            <div className="text-sm font-medium">Both</div>
                            <p className="text-muted-foreground mt-0.5 text-xs">Analyze & attach</p>
                          </div>
                        </label>
                      </RadioGroup>
                    </div>
                  )}

                {agentData?.client !== "reddit" && form.watch("images").length === 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="generateAIImages"
                        checked={generateAIImages}
                        onCheckedChange={(checked) => setGenerateAIImages(checked === true)}
                      />
                      <Label
                        htmlFor="generateAIImages"
                        className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                      >
                        Generate AI images from post content
                      </Label>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="text-muted-foreground h-4 w-4 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>
                            After your post is created, AI will analyze the content and
                            automatically generate matching images
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                    {generateAIImages && (
                      <div className="ml-6 space-y-3">
                        <div className="space-y-2">
                          <Label className="text-sm">AI Model</Label>
                          <Select
                            value={aiImageModel}
                            onValueChange={(value) =>
                              setAiImageModel(
                                value as
                                  | "dall-e-3"
                                  | "gpt-image-1"
                                  | "flux-pro"
                                  | "flux-dev"
                                  | "flux-schnell",
                              )
                            }
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {/* <SelectItem value="gpt-image-1">GPT Image 1 (Advanced)</SelectItem> */}
                              <SelectItem value="flux-pro">Flux Pro (Best Quality)</SelectItem>
                              <SelectItem value="flux-dev">Flux Dev (Balanced)</SelectItem>
                              <SelectItem value="flux-schnell">Flux Schnell (Fastest)</SelectItem>
                              <SelectItem value="dall-e-3">DALL-E 3 (Fast)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">Number of images</Label>
                          <Select
                            value={aiImageCount.toString()}
                            onValueChange={(value) => setAiImageCount(parseInt(value) as 1 | 2 | 3)}
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="1">1 image</SelectItem>
                              <SelectItem value="2">2 images</SelectItem>
                              <SelectItem value="3">3 images</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id="useCustomPrompt"
                              checked={useCustomPrompt}
                              onCheckedChange={(checked) => setUseCustomPrompt(checked === true)}
                            />
                            <Label htmlFor="useCustomPrompt" className="text-sm">
                              Use custom image prompt
                            </Label>
                          </div>
                          {useCustomPrompt && (
                            <Textarea
                              placeholder="Describe the image you want to generate..."
                              value={customImagePrompt}
                              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                                setCustomImagePrompt(e.target.value)
                              }
                              className="min-h-[80px]"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Variation Generation Option - Not available for Reddit */}
                {agentData?.client !== "reddit" && (
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="generateVariations"
                      checked={generateVariations}
                      onCheckedChange={(checked) => setGenerateVariations(checked === true)}
                    />
                    <Label
                      htmlFor="generateVariations"
                      className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Generate variations
                    </Label>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="text-muted-foreground h-4 w-4 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          Generate 4 alternative versions of your post using additional AI
                          processing
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                )}

                {supportsKnowledgeGrounding && (
                  <div className="space-y-4 rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="flex items-center gap-2 text-sm font-medium">
                          <BookOpenIcon className="size-4" />
                          Knowledge base
                        </h3>
                      </div>
                      <Switch
                        id="enableKnowledgeGrounding"
                        checked={useKnowledgeGrounding}
                        onCheckedChange={(checked) => {
                          const enabled = checked === true
                          setUseKnowledgeGrounding(enabled)
                          if (!enabled) {
                            setKnowledgeGroundingMode("loose")
                          }
                        }}
                      />
                    </div>

                    <RadioGroup
                      value={knowledgeGroundingMode}
                      onValueChange={(value) =>
                        setKnowledgeGroundingMode(value as "loose" | "strict")
                      }
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      <label
                        htmlFor="knowledge-loose"
                        className={`flex cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left transition-colors ${
                          knowledgeGroundingMode === "loose" ? "border-primary bg-primary/5" : ""
                        } ${!useKnowledgeGrounding ? "pointer-events-none opacity-50" : ""}`}
                      >
                        <RadioGroupItem
                          id="knowledge-loose"
                          value="loose"
                          checked={knowledgeGroundingMode === "loose"}
                          disabled={!useKnowledgeGrounding}
                        />
                        <div className="space-y-1">
                          <span className="text-sm font-medium">Flexible</span>
                          <p className="text-muted-foreground text-xs">
                            Prefer knowledge base; fall back to persona context if needed.
                          </p>
                        </div>
                      </label>
                      <label
                        htmlFor="knowledge-strict"
                        className={`flex cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left transition-colors ${
                          knowledgeGroundingMode === "strict" ? "border-primary bg-primary/5" : ""
                        } ${!useKnowledgeGrounding ? "pointer-events-none opacity-50" : ""}`}
                      >
                        <RadioGroupItem
                          id="knowledge-strict"
                          value="strict"
                          checked={knowledgeGroundingMode === "strict"}
                          disabled={!useKnowledgeGrounding}
                        />
                        <div className="space-y-1">
                          <span className="text-sm font-medium">Strict</span>
                          <p className="text-muted-foreground text-xs">
                            Use only approved knowledge base facts; stop if no match.
                          </p>
                        </div>
                      </label>
                    </RadioGroup>
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button
                    variant="ghost"
                    disabled={isFormDisabled}
                    type="button"
                    onClick={() => {
                      form.reset()
                      setVideos([]) // Reset videos
                      if (supportsKnowledgeGrounding) {
                        setUseKnowledgeGrounding(manualGroundingDefaults.enabled)
                        setKnowledgeGroundingMode(manualGroundingDefaults.mode)
                      }
                    }}
                  >
                    Clear
                  </Button>
                  <CreateOneOffSubmitDialog
                    open={isDialogOpen}
                    onOpenChange={setIsDialogOpen}
                    onSubmit={handleUpload}
                    isLoading={isSubmitting}
                  />
                  <DialogUpgradeAccount
                    open={showUpgradeDialog}
                    onOpenChange={setShowUpgradeDialog}
                    featureName="Creating posts"
                  />
                  {canSubmit ? (
                    <Button
                      loading={isSubmitting}
                      type="submit"
                      className="gap-2"
                      disabled={!form.watch("text").trim()}
                    >
                      <Sparkles className="size-4" />
                      Generate Post
                    </Button>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button disabled type="submit" className="gap-2">
                            <Sparkles className="size-4" />
                            Generate Post
                          </Button>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {!hasAgencyPermission
                            ? agencyPermissionReason
                            : "Your Persona must be running to create a post."}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </form>
            </Form>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}

interface FilePreviewProps {
  name: string
  filePath: string
  fileSize: string
  onRemove: () => Promise<void>
  isUploading?: boolean
}

const FilePreview = ({ name, filePath, fileSize, onRemove }: FilePreviewProps) => {
  const [fileName, fileExtension] = formatFileName(name, 25)
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border p-1">
      <div className="group relative cursor-pointer overflow-hidden rounded-md">
        <img
          src={filePath}
          alt={fileName}
          className="aspect-video w-full rounded-md object-cover object-center"
        />
        <a
          target="_blank"
          href={filePath}
          className="bg-background/75 absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100"
        >
          <ExternalLinkIcon className="text-foreground size-4" />
        </a>
      </div>

      <div className="flex w-full items-center justify-between text-xs">
        <div className="flex grow flex-col">
          <p className="text-foreground line-clamp-1 font-medium">{fileName}</p>
          <span className="flex items-center gap-2">
            <p className="text-muted-foreground">{fileSize}</p>
            <p className="text-muted-foreground">.{fileExtension.toUpperCase()}</p>
          </span>
        </div>
        <Button variant="ghost" size="icon" className="shrink-0" onClick={onRemove}>
          <XIcon className="text-muted-foreground hover:text-destructive size-4" />
        </Button>
      </div>
    </div>
  )
}

const VideoPreview = ({ name, filePath, fileSize, onRemove }: FilePreviewProps) => {
  const [fileName, fileExtension] = formatFileName(name, 25)
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border p-1">
      <div className="group relative cursor-pointer overflow-hidden rounded-md">
        <video
          src={filePath}
          className="aspect-video w-full rounded-md object-cover object-center"
          preload="metadata"
          muted
        />
        <a
          target="_blank"
          href={filePath}
          className="bg-background/75 absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100"
        >
          <ExternalLinkIcon className="text-foreground size-4" />
        </a>
        <div className="absolute right-1 bottom-1 rounded bg-black/70 px-1.5 py-0.5">
          <VideoIcon className="h-3 w-3 text-white" />
        </div>
      </div>

      <div className="flex w-full items-center justify-between text-xs">
        <div className="flex grow flex-col">
          <p className="text-foreground line-clamp-1 font-medium">{fileName}</p>
          <span className="flex items-center gap-2">
            <p className="text-muted-foreground">{fileSize}</p>
            <p className="text-muted-foreground">.{fileExtension.toUpperCase()}</p>
          </span>
        </div>
        <Button variant="ghost" size="icon" className="shrink-0" onClick={onRemove}>
          <XIcon className="text-muted-foreground hover:text-destructive size-4" />
        </Button>
      </div>
    </div>
  )
}
