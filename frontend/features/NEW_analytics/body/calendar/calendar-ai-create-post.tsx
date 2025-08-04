"use client"

import React, { useState } from "react"
import { toast } from "@/utils/toast"
import { FileRejection, useDropzone } from "react-dropzone"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Separator } from "@/components/ui/separator"
import {
  Sparkles,
  ImagePlusIcon,
  XIcon,
  ChevronDownIcon,
  Info,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import CreateOneOffSubmitDialog from "../create/create-one-off-submit-dialog"
import { useForm } from "react-hook-form"
import z from "zod"
import { createOneOffPostSchema } from "@/schemas/create/upload-schema"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { uploadImagesToSupabase } from "../create/create-one-off-utils"
import { createPost } from "@/mutations/agent/create/createPost"
import { useAgentAnalytics } from "../../analytics-provider"
import { trackFeatureUsed } from "@/lib/posthog-events"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"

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
  } else {
    return `${(size / 1024 / 1024).toFixed(0)}MB`
  }
}

const FilePreview = ({ 
  name, 
  filePath, 
  fileSize, 
  onRemove 
}: { 
  name: string
  filePath: string
  fileSize: string
  onRemove: () => void 
}) => {
  return (
    <div className="relative aspect-square rounded-md border bg-card overflow-hidden group">
      <img
        src={filePath}
        alt={name}
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-white hover:text-white"
          onClick={onRemove}
        >
          <XIcon className="h-4 w-4" />
        </Button>
      </div>
      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white p-2">
        <p className="text-xs truncate">{name}</p>
        <p className="text-xs opacity-80">{fileSize}</p>
      </div>
    </div>
  )
}

export default function CalendarAICreatePost() {
  const form = useForm<z.infer<typeof createOneOffPostSchema>>({
    resolver: zodResolver(createOneOffPostSchema),
    defaultValues: {
      text: "",
      images: [],
    },
  })
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [openValue, setOpenValue] = useState<string[]>([])
  const { agentData } = useAgentAnalytics()
  
  // Get the appropriate accepted image types based on client
  const acceptedImageTypes = agentData?.client === "linkedin" 
    ? ACCEPTED_IMAGE_TYPES_LINKEDIN 
    : ACCEPTED_IMAGE_TYPES_TWITTER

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
            } else {
              resolve(file)
            }
            URL.revokeObjectURL(img.src)
          }
          img.onerror = () => {
            URL.revokeObjectURL(img.src)
            resolve(null)
          }
        })

      const validImages = (await Promise.all(newImages.map(checkImageDimensions))).filter(
        (img): img is File => img !== null,
      )

      if (validImages.length > 0) {
        form.setValue("images", [...images, ...validImages])
      }
    }

    // Show error toast if any files were rejected
    const totalErrors = Object.values(errorCounts).reduce((a, b) => a + b, 0)
    if (totalErrors > 0) {
      const errorMessages = []
      if (errorCounts["duplicates"] > 0) {
        errorMessages.push(`${errorCounts["duplicates"]} duplicate file${errorCounts["duplicates"] > 1 ? "s" : ""}`)
      }
      if (errorCounts["file-too-large"] > 0) {
        errorMessages.push(`${errorCounts["file-too-large"]} file${errorCounts["file-too-large"] > 1 ? "s" : ""} too large`)
      }
      if (errorCounts["file-too-small"] > 0) {
        errorMessages.push(`${errorCounts["file-too-small"]} image${errorCounts["file-too-small"] > 1 ? "s" : ""} under 400x400px`)
      }
      if (errorCounts["file-not-supported"] > 0) {
        errorMessages.push(`${errorCounts["file-not-supported"]} unsupported file${errorCounts["file-not-supported"] > 1 ? "s" : ""}`)
      }
      if (errorCounts["other"] > 0) {
        errorMessages.push(`${errorCounts["other"]} file${errorCounts["other"] > 1 ? "s" : ""} rejected`)
      }

      toast({
        title: "Some files were not added",
        description: errorMessages.join(", "),
        variant: "destructive",
      })
    }
  }

  const handleSubmit = () => {
    // This should only be called if text is not empty due to button being disabled
    // But we'll still check just to be safe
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
    let formValues = form.getValues()
    
    // Double-check that we have content before proceeding
    if (!formValues.text.trim()) {
      toast({
        title: "Post instructions required",
        description: "Please provide instructions for your AI post.",
        variant: "destructive",
      })
      setIsSubmitting(false)
      setIsDialogOpen(false)
      return
    }
    
    if (formValues.images.length !== 0) {
      const { data, error } = await uploadImagesToSupabase(formValues.images, agentData.id)
      if (!data || error) {
        console.error("Error uploading images:", error)
        toast({
          title: "Error uploading images",
          description: "Please try again.",
          variant: "destructive",
        })
        setIsSubmitting(false)
        return
      }
      formValues.images = data
      form.setValue("images", data)
    }

    const { data: createData, error: createError } = await createPost(formValues, agentData.id)
    if (createError || !createData) {
      console.error("Error creating post: ", createError)
      toast({
        title: "Error creating post",
        description: "Please try again later.",
        variant: "destructive",
      })
    } else {
      trackFeatureUsed('manual_content_creation', {
        agent_id: agentData.id,
        has_images: formValues.images.length > 0,
        text_length: formValues.text.length,
      })
      toast({
        title: "Post generation started",
        description: "Your post is being created and will appear in your feed soon.",
      })
    }
    
    form.reset()
    setIsDialogOpen(false)
    setIsSubmitting(false)
  }

  return (
    <div className="bg-card rounded-lg border">
      <Accordion type="multiple" value={openValue} onValueChange={setOpenValue}>
        <AccordionItem value="create-post" className="border-0">
          <AccordionTrigger className="group hover:bg-muted/50 rounded-t-lg px-4 hover:no-underline">
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-primary/10 p-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <div className="flex flex-col items-start">
                  <h3 className="font-semibold text-base">AI Post Creator</h3>
                  <p className="text-muted-foreground text-xs">
                    Let your AI persona craft the perfect post
                  </p>
                </div>
              </div>
              <ChevronDownIcon className="text-muted-foreground size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4 border-t">
            <Alert className="border-info bg-info/5 mb-4 mt-4">
              <Info className="text-info size-4" />
              <AlertDescription className="text-xs">
                Your AI persona will create a unique post based on your instructions. This takes 2-3 minutes, 
                then the post will appear in your feed for scheduling.
              </AlertDescription>
            </Alert>
            
            <Form {...form}>
              <form onSubmit={(e) => {
                e.preventDefault()
                // Only submit if text is not empty
                if (form.watch("text").trim()) {
                  form.handleSubmit(handleSubmit)()
                }
              }} className="space-y-4">
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Sparkles className="text-primary size-3" />
                        Post Instructions
                      </FormLabel>
                      <FormControl>
                        <TextareaWithLimit
                          className="min-h-[100px] resize-none"
                          maxLength={1000}
                          placeholder="Example: Share insights about productivity, discuss tech trends..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                {/* <FormField
                  control={form.control}
                  name="images"
                  render={({ field }) => (
                    <FormItem>
                          <FormLabel className="mb-2 text-sm font-medium">
                            Attachments (Optional)
                          </FormLabel>
                      <FormControl>
                        <div className="space-y-3">
                          <div
                            {...getRootProps()}
                            className={`cursor-pointer rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                              isDragActive
                                ? "border-primary bg-primary/5"
                                : "border-muted-foreground/25 hover:border-primary/50"
                            }`}
                          >
                            <input {...getInputProps()} />
                            <div className="flex flex-col items-center gap-2">
                              <ImagePlusIcon className="text-muted-foreground size-5" />
                              <p className="text-muted-foreground text-sm">
                                {isDragActive ? "Drop images here" : "Click or drag to add images"}
                              </p>
                              <p className="text-muted-foreground text-xs">
                                {agentData?.client === "linkedin" ? "PNG, JPEG" : "PNG, JPEG, GIF, WebP"} (max {MAX_IMAGE_COUNT} images, {(MAX_IMAGE_SIZE / 1024 / 1024).toFixed(0)}MB each)
                              </p>
                            </div>
                          </div>
                          
                          {field.value.length > 0 && (
                            <div className="grid grid-cols-2 gap-2">
                              {field.value.map((image, idx) => {
                                const url = image instanceof File ? URL.createObjectURL(image) : image.signedUrl!
                                return (
                                  <FilePreview
                                    key={`${image.name}_${idx}`}
                                    name={image.name}
                                    filePath={url}
                                    fileSize={formatFileSize(image.size)}
                                    onRemove={() => {
                                      const updatedImages = field.value.filter((_, i) => i !== idx)
                                      field.onChange(updatedImages)
                                    }}
                                  />
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                /> */}
                
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={!form.watch("text").trim()}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate AI Post
                </Button>
              </form>
            </Form>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      
      <CreateOneOffSubmitDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSubmit={handleUpload}
        isLoading={isSubmitting}
      />
    </div>
  )
}