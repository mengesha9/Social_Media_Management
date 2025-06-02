"use client"

import InputCollection from "@/components/custom/input-collection"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { SectionCard } from "@/features/onboarding/content-steps/section-card"
import { toast } from "@/utils/toast"
import { businessesTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { X } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { FileRejection, useDropzone } from "react-dropzone"
import { useForm } from "react-hook-form"
import { v4 as uuidv4 } from "uuid"

const MAX_FILE_SIZE = 500 * 1024 * 1024 // 500MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
}

// File structure for frontend state
type LocalFile = {
  id: string
  name: string
  path?: string // Store the path from upload response
  size: number
  uploadStatus: "pending" | "uploading" | "success" | "error"
  file?: File // Keep reference to original file if needed
}

type InspirationFormData = {
  inspirationWebsites: string[]
  inspirationAccounts: string[]
  inspirationFiles: LocalFile[]
}

export default function ContentForm({
  business,
}: {
  business: InferSelectModel<typeof businessesTable>
}) {
  const [isUploading, setIsUploading] = useState(false)
  const [files, setFiles] = useState<LocalFile[]>([])

  // Stabilize default values to prevent render-time updates
  const defaultValues = useMemo(
    () => ({
      inspirationWebsites: business?.inspirationWebsites || [],
      inspirationAccounts: business?.inspirationAccounts || [],
      inspirationFiles: [],
    }),
    [business?.inspirationWebsites, business?.inspirationAccounts]
  )

  const form = useForm<InspirationFormData>({
    defaultValues,
  })

  // Track form file changes without causing render loops
  useEffect(() => {
    // Initialize files state with current form value
    const currentFiles = form.getValues("inspirationFiles")
    if (currentFiles) {
      setFiles(currentFiles)
    }

    const subscription = form.watch((value, { name }) => {
      if (name === "inspirationFiles" && value.inspirationFiles) {
        // Filter and type-cast to ensure valid LocalFile objects
        const validFiles = value.inspirationFiles.filter(
          (file): file is LocalFile =>
            file != null &&
            typeof file.id === "string" &&
            typeof file.name === "string" &&
            typeof file.size === "number" &&
            typeof file.uploadStatus === "string"
        )
        setFiles(validFiles)
      }
    })
    return () => subscription.unsubscribe()
  }, [form])

  // Upload files using API
  const uploadFiles = useCallback(
    async (filesToUpload: File[]) => {
      if (!business?.id) {
        toast({
          title: "Error",
          description: "No business ID found",
          variant: "destructive",
        })
        return
      }

      // Create local file records immediately
      const newLocalFiles: LocalFile[] = filesToUpload.map((file) => ({
        id: uuidv4(),
        name: file.name,
        size: file.size,
        uploadStatus: "pending" as const,
        file: file,
      }))

      // Add files to form state with pending status
      const currentFiles = form.getValues("inspirationFiles")
      form.setValue("inspirationFiles", [...currentFiles, ...newLocalFiles])

      setIsUploading(true)

      // Update files to uploading status
      const updatingFiles = [
        ...currentFiles,
        ...newLocalFiles.map((f) => ({
          ...f,
          uploadStatus: "uploading" as const,
        })),
      ]
      form.setValue("inspirationFiles", updatingFiles)

      try {
        const formData = new FormData()
        filesToUpload.forEach((file) => formData.append("files", file))

        const metadata = {
          businessId: business.id,
          category: "inspiration",
        }
        formData.append("metadata", JSON.stringify(metadata))

        const response = await fetch("/api/files", {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const errorText = await response.text()
          console.error("Upload API error response:", {
            status: response.status,
            statusText: response.statusText,
            body: errorText,
          })

          let errorData
          try {
            errorData = JSON.parse(errorText)
          } catch {
            errorData = { error: errorText || "Upload failed" }
          }

          throw new Error(
            errorData.error || `HTTP ${response.status}: ${response.statusText}`
          )
        }

        // Update files to success status and store paths
        const data = await response.json()
        const successFiles = form.getValues("inspirationFiles").map((file) => {
          const uploadedFile = newLocalFiles.find((f) => f.id === file.id)
          if (uploadedFile) {
            // Find the corresponding uploaded file from API response
            const responseFile = data.files?.find(
              (rf: { name: string; path: string }) => rf.name === file.name
            )
            return {
              ...file,
              uploadStatus: "success" as const,
              path: responseFile?.path || "",
              file: undefined,
            }
          }
          return file
        })
        form.setValue("inspirationFiles", successFiles)

        toast({
          title: "Files uploaded successfully",
          description: `${filesToUpload.length} file(s) uploaded`,
          variant: "success",
        })
      } catch (error) {
        console.error("Upload error:", error)

        // Update failed files to error status
        const errorFiles = form.getValues("inspirationFiles").map((file) => {
          const uploadedFile = newLocalFiles.find((f) => f.id === file.id)
          if (uploadedFile) {
            return { ...file, uploadStatus: "error" as const }
          }
          return file
        })
        form.setValue("inspirationFiles", errorFiles)

        toast({
          title: "Upload failed",
          description:
            error instanceof Error ? error.message : "Please try again",
          variant: "destructive",
        })
      } finally {
        setIsUploading(false)
      }
    },
    [business?.id, form]
  )

  // Remove file from local state
  const removeFile = useCallback(
    (fileId: string) => {
      const currentFiles = form.getValues("inspirationFiles")
      const updatedFiles = currentFiles.filter((file) => file.id !== fileId)
      form.setValue("inspirationFiles", updatedFiles)
      setFiles(updatedFiles) // Update local state as well

      toast({
        title: "File removed",
        description: "File has been removed from the list",
      })
    },
    [form]
  )

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
      // Handle rejected files
      if (rejectedFiles.length > 0) {
        const errors = rejectedFiles
          .map((rejection) => {
            const error = rejection.errors[0]
            if (error.code === "file-too-large") {
              return `${rejection.file.name} is too large (max 500MB)`
            }
            return `${rejection.file.name}: ${error.message}`
          })
          .join(", ")

        toast({
          title: "Some files were rejected",
          description: errors,
          variant: "destructive",
        })
      }

      if (acceptedFiles.length > 0) {
        // Check current files plus new files don't exceed limit
        const currentFiles = form.getValues("inspirationFiles")
        if (currentFiles.length + acceptedFiles.length > 10) {
          toast({
            title: "Too many files",
            description: "You can only have up to 10 files total",
            variant: "destructive",
          })
          return
        }

        uploadFiles(acceptedFiles)
      }
    },
    [uploadFiles, form]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_FILE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  })

  const onSubmit = useCallback(
    async (data: InspirationFormData) => {
      console.log("Form data: ", data)
      console.log("Business object: ", business)

      if (!business?.id) {
        toast({
          title: "Error",
          description: "No business ID found",
          variant: "destructive",
        })
        return
      }

      // Validate business ID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      if (!uuidRegex.test(business.id)) {
        toast({
          title: "Error",
          description: "Invalid business ID format",
          variant: "destructive",
        })
        console.error("Invalid business ID:", business.id)
        return
      }

      // Check if all files are uploaded successfully
      const pendingFiles = data.inspirationFiles.filter(
        (f) => f.uploadStatus !== "success"
      )
      if (pendingFiles.length > 0) {
        toast({
          title: "Files still uploading",
          description: "Please wait for all files to finish uploading",
          variant: "destructive",
        })
        return
      }

      // Validate URLs
      const validWebsites = data.inspirationWebsites.filter(url => {
        try {
          new URL(url)
          return true
        } catch {
          return false
        }
      })

      if (validWebsites.length !== data.inspirationWebsites.length) {
        toast({
          title: "Invalid URLs",
          description: "Please ensure all website URLs are valid and include http:// or https://",
          variant: "destructive",
        })
        return
      }

      try {
        // Prepare request body (files are already handled by upload API)
        const requestBody = {
          businessId: business.id,
          inspirationWebsites: validWebsites,
          inspirationAccounts: data.inspirationAccounts.filter(account => account.trim() !== ""),
          // Don't include files - they're already saved by the upload API
        }

        console.log("Request body: ", requestBody)

        const response = await fetch("/api/business", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        })

        if (!response.ok) {
          const errorText = await response.text()
          console.error("API Error Response:", {
            status: response.status,
            statusText: response.statusText,
            body: errorText
          })
          
          let errorData
          try {
            errorData = JSON.parse(errorText)
          } catch {
            errorData = { error: errorText || "Update failed" }
          }
          
          throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`)
        }

        const result = await response.json()

        toast({
          title: "Content preferences saved",
          description: "Your inspiration content has been successfully saved.",
          variant: "success",
        })

        console.log("Business updated:", result)
      } catch (error) {
        console.error("Submission error:", error)
        toast({
          title: "Save failed",
          description:
            error instanceof Error ? error.message : "Please try again",
          variant: "destructive",
        })
      }
    },
    [business]
  )

  return (
    <div className="h-fit">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Content Research</h3>
        <p className="text-muted-foreground text-sm">
          Provide examples and inspiration to help us understand your brand
          voice and content style.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="mt-6 flex flex-1 flex-col gap-4">
          <SectionCard className="max-w-screen-md">
            <Form {...form}>
              <form
                id="target-form"
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <FormField
                  control={form.control}
                  name="inspirationWebsites"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        What websites do you want to use as inspiration for your
                        content?
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="https://www.google.com"
                          buttonText="Add website"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="inspirationAccounts"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        What X accounts do you want to use as inspiration for
                        your content?
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="username"
                          buttonText="Add account"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="inspirationFiles"
                  render={() => (
                    <FormItem>
                      <FormLabel>Upload inspiration files</FormLabel>
                      <FormControl>
                        <div
                          {...getRootProps()}
                          className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                            isDragActive
                              ? "border-primary bg-primary/5"
                              : "border-muted-foreground/25 hover:border-primary/50"
                          } ${isUploading ? "pointer-events-none opacity-50" : ""}`}
                        >
                          <input {...getInputProps()} disabled={isUploading} />
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-muted-foreground text-sm">
                              {isDragActive
                                ? "Drop the files here"
                                : "Drag & drop files here, or click to select files"}
                            </p>
                            <p className="text-muted-foreground text-xs">
                              Accepted files: PDF, TXT, DOCX (max 500MB each, up
                              to 10 files)
                            </p>
                          </div>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Files display moved outside FormField to prevent render loops */}
                {files && files.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm font-medium">Uploaded files:</p>
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="bg-muted/50 flex items-center justify-between rounded p-2 text-sm"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="truncate">{file.name}</span>
                          {file.uploadStatus === "uploading" && (
                            <span className="text-muted-foreground text-xs">
                              (uploading...)
                            </span>
                          )}
                          {file.uploadStatus === "error" && (
                            <span className="text-destructive text-xs">
                              (failed)
                            </span>
                          )}
                          {file.uploadStatus === "success" && (
                            <span className="text-xs text-green-600">✓</span>
                          )}
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2">
                          <span className="text-muted-foreground">
                            {(file.size / (1024 * 1024)).toFixed(2)}MB
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            disabled={
                              isUploading && file.uploadStatus === "uploading"
                            }
                            onClick={(e) => {
                              e.stopPropagation()
                              removeFile(file.id)
                            }}
                            type="button"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <Button
                  type="submit"
                  loading={form.formState.isSubmitting || isUploading}
                  disabled={isUploading}
                >
                  Submit
                </Button>
              </form>
            </Form>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
