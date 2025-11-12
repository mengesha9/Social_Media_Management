"use client"
import React, { useMemo, useState } from "react"
import { useDropzone, FileRejection } from "react-dropzone"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/utils/toast"
import { uploadImagesToSupabase } from "../NEW_analytics/body/create/create-one-off-utils"
import { uploadDocumentsToSupabase } from "../NEW_analytics/body/create/document-upload-utils"
import { deleteImageWithStorage } from "@/mutations/agent/create/deleteImageWithStorage"
import { deleteDocumentWithStorage } from "@/mutations/agent/create/deleteDocumentWithStorage"
import { triggerImageDescription } from "@/mutations/agent/create/triggerImageDescription"
import { triggerDocumentSummary } from "@/mutations/agent/create/triggerDocumentParsing"
import { trackKnowledgeBaseUsage } from "@/lib/posthog-product-events"
import { 
  FileTextIcon,
  ImageIcon,
  Loader2Icon,
  XIcon,
  UploadIcon,
  InfoIcon,
  FileIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CrownIcon,
} from "lucide-react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"

// File type configurations - base configuration
const BASE_FILE_CONFIGS = {
  images: {
    maxSize: 5 * 1024 * 1024, // 5MB
    acceptedTypes: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/webp": [".webp"],
      "image/gif": [".gif"],
    },
    icon: ImageIcon,
    label: "Images",
    description: "PNG, JPG, WEBP, GIF (max 5MB)",
  },
  documents: {
    maxSize: 250 * 1024 * 1024, // 250MB
    acceptedTypes: {
      "application/pdf": [".pdf"],
      "text/plain": [".txt"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    },
    icon: FileTextIcon,
    label: "Documents",
    description: "PDF, TXT, DOCX (max 250MB)",
  },
}

// Get plan-based upload limits
const getFileConfigs = (userPlan: "free" | "trial" | "standard" | "pro" = "free") => {
  // Trial users get Pro benefits (unlimited uploads)
  const isPro = userPlan === "pro" || userPlan === "trial"
  const isStandard = userPlan === "standard"
  
  return {
    images: {
      ...BASE_FILE_CONFIGS.images,
      maxCount: isPro ? 999 : (isStandard ? 5 : 2), // Pro/Trial: unlimited (999), Standard: 5, Free: 2
    },
    documents: {
      ...BASE_FILE_CONFIGS.documents,
      maxCount: isPro ? 999 : (isStandard ? 10 : 2), // Pro/Trial: unlimited (999), Standard: 10, Free: 2
    },
  }
}

// Combine all accepted types for the unified dropzone
const ALL_ACCEPTED_TYPES = {
  ...BASE_FILE_CONFIGS.images.acceptedTypes,
  ...BASE_FILE_CONFIGS.documents.acceptedTypes,
}

const MAX_FILE_SIZE = Math.max(BASE_FILE_CONFIGS.images.maxSize, BASE_FILE_CONFIGS.documents.maxSize)

interface FileWithStatus {
  file: File
  type: "image" | "document"
  status: "pending" | "uploading" | "success" | "error"
  error?: string
  uploadedData?: any
}

interface UnifiedFileUploadProps {
  agentId: string
  images: any[]
  documents: any[]
  userPlan?: "free" | "trial" | "standard" | "pro"
  onImagesUpdate: (images: any[]) => void
  onDocumentsUpdate: (documents: any[]) => void
}

const formatFileSize = (size: number) => {
  if (size < 1024) return `${size}B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)}KB`
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(0)}MB`
  return `${(size / 1024 / 1024 / 1024).toFixed(0)}GB`
}

const formatFileName = (name: string, cutoff: number = 25) => {
  const lastDotIndex = name.lastIndexOf(".")
  if (lastDotIndex === -1) return [name, ""]
  
  const baseName = name.substring(0, lastDotIndex)
  const extension = name.substring(lastDotIndex + 1)
  
  if (baseName.length > cutoff) {
    return [`${baseName.slice(0, cutoff)}...`, extension]
  }
  return [baseName, extension]
}

const getFileType = (file: File): "image" | "document" | null => {
  const imageTypes = Object.keys(BASE_FILE_CONFIGS.images.acceptedTypes)
  const documentTypes = Object.keys(BASE_FILE_CONFIGS.documents.acceptedTypes)
  
  if (imageTypes.includes(file.type)) return "image"
  if (documentTypes.includes(file.type)) return "document"
  return null
}

export default function UnifiedFileUpload({
  agentId,
  images,
  documents,
  userPlan = "free",
  onImagesUpdate,
  onDocumentsUpdate,
}: UnifiedFileUploadProps) {
  const [filesQueue, setFilesQueue] = useState<FileWithStatus[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<{ type: "image" | "document", item: any } | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [reprocessingDocs, setReprocessingDocs] = useState<Record<string, boolean>>({})

  // Get plan-based file configs
  const FILE_CONFIGS = getFileConfigs(userPlan)

  // Calculate current counts
  const currentImageCount = images.length
  const currentDocumentCount = documents.length

  // Handle file drop
  const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    // Process rejected files
    const errorMessages: string[] = []
    
    rejectedFiles.forEach((rejection) => {
      const error = rejection.errors[0]
      if (error.code === "file-too-large") {
        errorMessages.push(`${rejection.file.name}: File too large`)
      } else if (error.code === "file-invalid-type") {
        errorMessages.push(`${rejection.file.name}: Invalid file type`)
      }
    })

    if (errorMessages.length > 0) {
      toast({
        title: "Some files were rejected",
        description: errorMessages.join(", "),
        variant: "destructive",
      })
    }

    // Process accepted files
    const newFiles: FileWithStatus[] = []
    const imageFiles: File[] = []
    const documentFiles: File[] = []

    acceptedFiles.forEach((file) => {
      const fileType = getFileType(file)
      if (!fileType) return

      // Check file limits
      if (fileType === "image") {
        if (file.size > FILE_CONFIGS.images.maxSize) {
          errorMessages.push(`${file.name}: Image too large (max 5MB)`)
          return
        }
        if (currentImageCount + imageFiles.length >= FILE_CONFIGS.images.maxCount) {
          if (FILE_CONFIGS.images.maxCount === 999) {
            // Pro/Trial users hit technical limit
            errorMessages.push(`Cannot add more than 999 images`)
          } else {
            const limitText = userPlan === "standard" 
              ? `Standard plan limit: ${FILE_CONFIGS.images.maxCount} images` 
              : `Free plan limit: ${FILE_CONFIGS.images.maxCount} images`
            errorMessages.push(`Cannot add more images. ${limitText}. Upgrade to Pro for unlimited.`)
          }
          return
        }
        // Check for duplicates
        if (images.some(img => img.name === file.name && img.size === file.size)) {
          errorMessages.push(`${file.name}: Already uploaded`)
          return
        }
        imageFiles.push(file)
      } else if (fileType === "document") {
        if (file.size > FILE_CONFIGS.documents.maxSize) {
          errorMessages.push(`${file.name}: Document too large (max 250MB)`)
          return
        }
        if (currentDocumentCount + documentFiles.length >= FILE_CONFIGS.documents.maxCount) {
          if (FILE_CONFIGS.documents.maxCount === 999) {
            // Pro/Trial users hit technical limit
            errorMessages.push(`Cannot add more than 999 documents`)
          } else {
            const limitText = userPlan === "standard" 
              ? `Standard plan limit: ${FILE_CONFIGS.documents.maxCount} documents` 
              : `Free plan limit: ${FILE_CONFIGS.documents.maxCount} documents`
            errorMessages.push(`Cannot add more documents. ${limitText}. Upgrade to Pro for unlimited.`)
          }
          return
        }
        // Check for duplicates
        if (documents.some(doc => doc.name === file.name && doc.size === file.size)) {
          errorMessages.push(`${file.name}: Already uploaded`)
          return
        }
        documentFiles.push(file)
      }

      newFiles.push({
        file,
        type: fileType,
        status: "pending",
      })
    })

    if (errorMessages.length > 0) {
      toast({
        title: "Upload issues",
        description: errorMessages.slice(0, 3).join(", "),
        variant: "warning",
      })
    }

    if (newFiles.length === 0) return

    // Add files to queue
    setFilesQueue(prev => [...prev, ...newFiles])

    // Start upload process
    await uploadFiles(imageFiles, documentFiles)
  }

  const uploadFiles = async (imageFiles: File[], documentFiles: File[]) => {
    setIsUploading(true)

    try {
      // Upload images if any
      if (imageFiles.length > 0) {
        const { data, error } = await uploadImagesToSupabase(imageFiles, agentId)
        
        if (data && !error) {
          // Track usage
          data.forEach(img => {
            trackKnowledgeBaseUsage("file_uploaded", "image", img.size || 0, agentId)
          })

          // Trigger AI descriptions
          const imageIds = data.map(img => img.id)
          triggerImageDescription(imageIds)

          // Update parent component
          onImagesUpdate([...images, ...data])

          // Update queue status
          setFilesQueue(prev => 
            prev.map(f => 
              imageFiles.includes(f.file) 
                ? { ...f, status: "success" as const, uploadedData: data.find(d => d.name === f.file.name) }
                : f
            )
          )

          toast({
            title: "Images uploaded",
            description: `${data.length} image${data.length > 1 ? "s" : ""} uploaded successfully`,
          })
        } else {
          // Mark image files as failed
          setFilesQueue(prev => 
            prev.map(f => 
              imageFiles.includes(f.file) 
                ? { ...f, status: "error" as const, error: "Upload failed" }
                : f
            )
          )
        }
      }

      // Upload documents if any
      if (documentFiles.length > 0) {
        const { data, error } = await uploadDocumentsToSupabase(documentFiles, agentId)
        
        if (data && !error) {
          // Track usage
          data.forEach(doc => {
            trackKnowledgeBaseUsage("file_uploaded", "document", doc.size || 0, agentId)
          })

          // Trigger document processing
          const documentIds = data.map(doc => doc.id)
          const { triggerDocumentParsing } = await import("@/mutations/agent/create/triggerDocumentParsing")
          await triggerDocumentParsing(documentIds)
          await triggerDocumentSummary(documentIds)

          // Update parent component
          onDocumentsUpdate([...documents, ...data])

          // Update queue status
          setFilesQueue(prev => 
            prev.map(f => 
              documentFiles.includes(f.file) 
                ? { ...f, status: "success" as const, uploadedData: data.find(d => d.name === f.file.name) }
                : f
            )
          )

          toast({
            title: "Documents uploaded",
            description: `${data.length} document${data.length > 1 ? "s" : ""} uploaded successfully`,
          })
        } else {
          // Mark document files as failed
          setFilesQueue(prev => 
            prev.map(f => 
              documentFiles.includes(f.file) 
                ? { ...f, status: "error" as const, error: "Upload failed" }
                : f
            )
          )
        }
      }
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload failed",
        description: "An error occurred during upload",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
      // Clear successful uploads from queue after a delay
      setTimeout(() => {
        setFilesQueue(prev => prev.filter(f => f.status !== "success"))
      }, 3000)
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return

    setIsDeleting(true)
    
    try {
      if (itemToDelete.type === "image") {
        const { error } = await deleteImageWithStorage(itemToDelete.item.id)
        if (!error) {
          trackKnowledgeBaseUsage("file_deleted", "image", itemToDelete.item.size || 0, agentId)
          onImagesUpdate(images.filter(img => img.id !== itemToDelete.item.id))
          toast({
            title: "Image deleted",
            description: "The image has been removed",
          })
        }
      } else {
        const { error } = await deleteDocumentWithStorage(itemToDelete.item.id)
        if (!error) {
          trackKnowledgeBaseUsage("file_deleted", "document", itemToDelete.item.size || 0, agentId)
          onDocumentsUpdate(documents.filter(doc => doc.id !== itemToDelete.item.id))
          toast({
            title: "Document deleted",
            description: "The document has been removed",
          })
        }
      }
    } catch (error) {
      toast({
        title: "Delete failed",
        description: "Failed to delete the file",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
      setDeleteDialogOpen(false)
      setItemToDelete(null)
    }
  }

  const handleReprocessDocument = async (document: any) => {
    if (!document?.id) return

    setReprocessingDocs((prev) => ({ ...prev, [document.id]: true }))

    try {
      const { triggerDocumentParsing } = await import("@/mutations/agent/create/triggerDocumentParsing")

      await triggerDocumentParsing([document.id])
      await triggerDocumentSummary([document.id])

      onDocumentsUpdate(
        documents.map((doc) =>
          doc.id === document.id
            ? {
                ...doc,
                isParsed: false,
                parseError: null,
                ai_summary: null,
                updated_at: new Date().toISOString(),
              }
            : doc,
        ),
      )

      toast({
        title: "Re-index triggered",
        description: "We’re refreshing this document’s knowledge. This usually takes a few moments.",
      })
    } catch (error) {
      toast({
        title: "Re-index failed",
        description: "We couldn’t re-index this document. Please try again.",
        variant: "destructive",
      })
    } finally {
      setReprocessingDocs((prev) => {
        const { [document.id]: _, ...rest } = prev
        return rest
      })
    }
  }

  const documentStats = useMemo(() => {
    return documents.reduce(
      (acc, doc) => {
        const isReprocessing = !!reprocessingDocs[doc.id]

        if (doc?.parseError) {
          acc.error += 1
        } else if (isReprocessing || !doc?.isParsed) {
          acc.processing += 1
        } else if (doc?.isParsed) {
          acc.ready += 1
        }

        return acc
      },
      { ready: 0, processing: 0, error: 0 },
    )
  }, [documents, reprocessingDocs])

  const removeFromQueue = (index: number) => {
    setFilesQueue(prev => prev.filter((_, i) => i !== index))
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ALL_ACCEPTED_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
    disabled: isUploading,
  })

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      {/* Upload Area */}
      <Card className="flex-shrink-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UploadIcon className="h-5 w-5" />
            Knowledge Base Upload
          </CardTitle>
          <CardDescription>
            Upload images and documents for your agent to use and reference
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Stats */}
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                <span className="font-medium">{currentImageCount}</span> / {FILE_CONFIGS.images.maxCount === 999 ? "Unlimited" : FILE_CONFIGS.images.maxCount} images
              </span>
            </div>
            <div className="flex items-center gap-2">
              <FileTextIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                <span className="font-medium">{currentDocumentCount}</span> / {FILE_CONFIGS.documents.maxCount === 999 ? "Unlimited" : FILE_CONFIGS.documents.maxCount} documents
              </span>
            </div>
            {userPlan !== "pro" && userPlan !== "trial" && (
              <Badge variant="outline" className="ml-auto">
                <CrownIcon className="h-3 w-3 mr-1" />
                {userPlan === "standard" ? "Standard" : "Free"} Plan
              </Badge>
            )}
            {userPlan === "trial" && (
              <Badge variant="default" className="ml-auto">
                <CrownIcon className="h-3 w-3 mr-1" />
                Pro Trial
              </Badge>
            )}
          </div>

          {/* Upgrade prompt for non-pro/non-trial users */}
          {userPlan !== "pro" && userPlan !== "trial" && (currentImageCount >= FILE_CONFIGS.images.maxCount || currentDocumentCount >= FILE_CONFIGS.documents.maxCount) && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3">
              <div className="flex items-center gap-2">
                <CrownIcon className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-medium">
                  {currentImageCount >= FILE_CONFIGS.images.maxCount ? "Image" : "Document"} limit reached
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Upgrade to Pro for unlimited uploads and advanced features.
              </p>
              <Link href="/dashboard/billing">
                <Button size="sm" variant="outline" className="mt-2">
                  Upgrade to Pro
                </Button>
              </Link>
            </div>
          )}

          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={`
              cursor-pointer rounded-lg border-2 border-dashed p-6 sm:p-8 text-center transition-all
              ${isDragActive 
                ? "border-primary bg-primary/5" 
                : "border-muted-foreground/25 hover:border-primary/50 hover:bg-accent/5"
              }
              ${isUploading ? "cursor-not-allowed opacity-50" : ""}
            `}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-3">
              {isUploading ? (
                <>
                  <Loader2Icon className="h-8 sm:h-10 w-8 sm:w-10 animate-spin text-muted-foreground" />
                  <p className="text-base sm:text-lg font-medium">Uploading files...</p>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-base sm:text-lg font-medium">
                      {isDragActive ? "Drop files here" : "Drag & drop files here"}
                    </p>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      or click to browse
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center mt-2">
                    <Badge variant="secondary" className="text-xs">
                      Images: PNG, JPG, WEBP, GIF (max 5MB)
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      Docs: PDF, TXT, DOCX (max 250MB)
                    </Badge>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Upload Queue */}
          {filesQueue.length > 0 && (
            <>
              <Separator />
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Upload Queue</h4>
                <div className="space-y-2 max-h-[150px] overflow-y-auto">
                  {filesQueue.map((item, index) => {
                    const [fileName, fileExt] = formatFileName(item.file.name)
                    const Icon = item.type === "image" ? ImageIcon : FileTextIcon
                    
                    return (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded-lg border p-2"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {fileName}.{fileExt}
                          </span>
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {item.type}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          {item.status === "pending" && (
                            <span className="text-xs text-muted-foreground">Pending</span>
                          )}
                          {item.status === "uploading" && (
                            <Loader2Icon className="h-4 w-4 animate-spin" />
                          )}
                          {item.status === "success" && (
                            <CheckCircleIcon className="h-4 w-4 text-green-500" />
                          )}
                          {item.status === "error" && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <AlertCircleIcon className="h-4 w-4 text-destructive" />
                                </TooltipTrigger>
                                <TooltipContent>
                                  {item.error || "Upload failed"}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          
                          {item.status !== "uploading" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeFromQueue(index)}
                              className="h-6 w-6 p-0"
                            >
                              <XIcon className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Existing Files Display - Now fills remaining height */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 flex-1 min-h-0 overflow-hidden">
        {/* Images Section */}
        <Card className="flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <ImageIcon className="h-4 w-4" />
                Images
              </CardTitle>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="text-muted-foreground hover:text-foreground transition-colors">
                      <InfoIcon className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent variant="outline" side="bottom" sideOffset={8}>
                    Images your agent can use when creating posts
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto min-h-0">
            {images.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
                <ImageIcon className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground">No images uploaded yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-3">
                {images.map((image) => (
                  <ImageCard
                    key={image.id}
                    image={image}
                    onDelete={() => {
                      setItemToDelete({ type: "image", item: image })
                      setDeleteDialogOpen(true)
                    }}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Documents Section */}
        <Card className="flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileTextIcon className="h-4 w-4" />
                Documents
              </CardTitle>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="text-muted-foreground hover:text-foreground transition-colors">
                      <InfoIcon className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent variant="outline" side="bottom" sideOffset={8}>
                    Documents your agent can reference and learn from
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto min-h-0">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] sm:text-xs">
              <Badge variant="secondary" className="flex items-center gap-1">
                <CheckCircleIcon className="h-3 w-3" />
                {documentStats.ready} ready
              </Badge>
              {(documentStats.processing > 0 || documents.length === 0) && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <Loader2Icon
                    className={`h-3 w-3 ${documentStats.processing > 0 ? "animate-spin" : ""}`}
                  />
                  {documentStats.processing} processing
                </Badge>
              )}
              {documentStats.error > 0 && (
                <Badge variant="destructive" className="flex items-center gap-1">
                  <AlertCircleIcon className="h-3 w-3" />
                  {documentStats.error} needs attention
                </Badge>
              )}
            </div>
            {documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
                <FileTextIcon className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground">No documents uploaded yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {documents.map((document) => (
                  <DocumentCard
                    key={document.id}
                    document={document}
                    isReprocessing={!!reprocessingDocs[document.id]}
                    onDelete={() => {
                      setItemToDelete({ type: "document", item: document })
                      setDeleteDialogOpen(true)
                    }}
                    onReprocess={() => handleReprocessDocument(document)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {itemToDelete?.type === "image" ? "Image" : "Document"}</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{itemToDelete?.item?.name}"? This action cannot be undone.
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
            <Button 
              variant="destructive" 
              onClick={handleDelete} 
              disabled={isDeleting}
            >
              {isDeleting && <Loader2Icon className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Image Card Component
function ImageCard({ image, onDelete }: { image: any; onDelete: () => void }) {
  const [fileName, fileExt] = formatFileName(image.name, 12)
  
  if (!image.signedUrl) {
    return (
      <div className="aspect-square rounded-lg border bg-muted animate-pulse" />
    )
  }

  return (
    <div className="group relative rounded-lg border overflow-hidden">
      <div className="aspect-square relative">
        <img 
          src={image.signedUrl} 
          alt={image.name} 
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            className="text-xs"
          >
            <XIcon className="h-3 w-3 mr-1" />
            Delete
          </Button>
        </div>
      </div>
      <div className="p-1.5 sm:p-2">
        <p className="text-[10px] sm:text-xs truncate" title={image.name}>
          {fileName}.{fileExt}
        </p>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-[10px] sm:text-xs text-muted-foreground">
            {formatFileSize(image.size)}
          </span>
          {image.ai_summary && (
            <Badge variant="secondary" className="text-[10px] h-4 px-1">
              AI
            </Badge>
          )}
        </div>
      </div>
    </div>
  )
}

// Document Card Component
function DocumentCard({
  document,
  onDelete,
  onReprocess,
  isReprocessing,
}: {
  document: any
  onDelete: () => void
  onReprocess: () => Promise<void>
  isReprocessing: boolean
}) {
  const [fileName, fileExt] = formatFileName(document.name, 25)
  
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

  const getStatus = () => {
    if (isReprocessing) {
      return {
        label: "Re-indexing",
        variant: "secondary" as const,
        icon: <Loader2Icon className="h-3 w-3 animate-spin" />,
      }
    }
    if (document.parseError) {
      return {
        label: "Needs attention",
        variant: "destructive" as const,
        icon: <AlertCircleIcon className="h-3 w-3" />,
      }
    }
    if (document.isParsed && document.ai_summary) {
      return {
        label: "AI ready",
        variant: "secondary" as const,
        icon: <CheckCircleIcon className="h-3 w-3" />,
      }
    }
    if (document.isParsed) {
      return {
        label: "Parsed",
        variant: "outline" as const,
      }
    }
    return {
      label: "Processing",
      variant: "outline" as const,
      icon: <Loader2Icon className="h-3 w-3 animate-spin" />,
    }
  }

  const status = getStatus()
  const lastUpdated = document.updated_at
    ? formatDistanceToNow(new Date(document.updated_at), { addSuffix: true }).replace("about ", "")
    : null
  const summaryTitle = document.ai_summary?.title || document.ai_summary?.summary

  return (
    <div className="group flex items-start justify-between rounded-lg border p-2 sm:p-3 hover:bg-accent/5">
      <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
        <span className="text-lg sm:text-2xl shrink-0">{getDocumentIcon()}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-medium truncate" title={document.name}>
            {fileName}.{fileExt}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-0.5 sm:mt-1">
            <span className="text-[10px] sm:text-xs text-muted-foreground">
              {formatFileSize(document.size)}
            </span>
            <Badge variant={status.variant} className="flex items-center gap-1 text-[10px] sm:text-xs h-4 sm:h-5 px-1 sm:px-2">
              {status.icon}
              {status.label}
            </Badge>
            {lastUpdated && (
              <span className="text-[10px] sm:text-xs text-muted-foreground">
                Updated {lastUpdated}
              </span>
            )}
          </div>
          {document.parseError ? (
            <p className="text-[10px] sm:text-xs text-destructive mt-1">
              {document.parseError}
            </p>
          ) : summaryTitle ? (
            <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 line-clamp-1">
              {summaryTitle}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          loading={isReprocessing}
          onClick={onReprocess}
          className="h-7 px-2 text-[10px] sm:text-xs"
        >
          Re-index
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="h-6 w-6 sm:h-8 sm:w-8 p-0"
        >
          <XIcon className="h-3 w-3 sm:h-4 sm:w-4" />
        </Button>
      </div>
    </div>
  )
}