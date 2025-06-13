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
import { updateContentFormStuff } from "@/mutations/onboarding/updateContentFormStuff"
import { createCharacterFromOnboarding } from "@/mutations/onboarding/createCharacterFromOnboarding"
import { inspirationSchema } from "@/schemas/onboarding/form-schemas"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { businessesTable, BusinessFile } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { FileIcon, ImageIcon, X } from "lucide-react"
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react"
import { FileRejection, useDropzone } from "react-dropzone"
import { useForm } from "react-hook-form"
import { v4 as uuidv4 } from "uuid"
import { z } from "zod"
import FilePreview from "@/components/custom/file-preview"
import { createClient as createSupabaseClient } from "@/lib/supabase/client"

const MAX_FILE_SIZE = 500 * 1024 * 1024 // 500MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
  // "image/png": [".png"],
  // "image/jpeg": [".jpg", ".jpeg"],
  // "image/gif": [".gif"],
}

// Helper to determine if a file is an image
//const isImageFile = (fileName: string): boolean => {
//  const extension = fileName.toLowerCase().split('.').pop() || '';
//  return ['png', 'jpg', 'jpeg', 'gif'].includes(extension);
//}

export default function ContentForm({
  user,
  setCompletedSteps,
  onComplete,
}: {
  user: UserInfo
  setCompletedSteps: Dispatch<
    SetStateAction<{
      socialMedia: boolean
      businessGoals: boolean
      contentResearch: boolean
      demoRegistration: boolean
    }>
  >
  onComplete: () => void
}) {
  const form = useForm<z.infer<typeof inspirationSchema>>({
    defaultValues: {
      inspirationWebsites: user.business?.inspirationWebsites || [],
      inspirationAccounts: user.business?.inspirationAccounts || [],
      inspirationFiles: (user.business?.inspirationFiles as any[]) || [],
    },
  })

  const onDrop = (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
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
      const currentFiles = form.getValues("inspirationFiles") || []
      if (currentFiles.length + acceptedFiles.length > 10) {
        toast({
          title: "Too many files",
          description: "You can only have up to 10 files total",
          variant: "destructive",
        })
        return
      }
      // don't add duplicates
      const newFiles = acceptedFiles.filter(
        (file) =>
          !currentFiles.some((f) => {
            // For File objects or BusinessFile objects
            const fName = typeof f === "string" ? f : "name" in f ? f.name : ""
            const fSize = typeof f === "string" ? 0 : "size" in f ? f.size : 0
            return fName === file.name && fSize === file.size
          })
      )

      // If all files were duplicates
      if (newFiles.length === 0) {
        // Special case for a single file
        if (acceptedFiles.length === 1) {
          toast({
            title: "Duplicate file",
            description: "This file already exists in your list",
            variant: "warning",
          })
        } else {
          toast({
            title: "Duplicate files",
            description: "These files already exist in your list",
            variant: "warning",
          })
        }
        return
      }

      // If some files were duplicates
      if (newFiles.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newFiles.length

        // Special case for a single duplicate
        if (duplicateCount === 1) {
          toast({
            title: "Duplicate file skipped",
            description: "One file was already in your list",
            variant: "warning",
          })
        } else {
          toast({
            title: "Duplicate files skipped",
            description: `${duplicateCount} files were already in your list`,
            variant: "warning",
          })
        }
      }

      form.setValue("inspirationFiles", [...currentFiles, ...newFiles] as any, {
        shouldDirty: true,
      })
    }
  }

  const handleRemoveFile = (idx: number) => {
    const currentFiles = form.getValues("inspirationFiles") || []
    const updatedFiles = currentFiles.filter((f, i) => i !== idx)
    form.setValue("inspirationFiles", updatedFiles as any, {
      shouldDirty: true,
    })
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_FILE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  })

  const files = form.watch("inspirationFiles")

  // Handle file upload
  const uploadFiles = async (
    filesToUpload: File[]
  ): Promise<{
    files: BusinessFile[]
    duplicates?: string[]
  }> => {
    if (!filesToUpload.length) return { files: [] }

    // no longer needed – uploading directly via signed URLs

    try {
      // Show upload started toast
      toast({
        title: filesToUpload.length === 1 ? "Uploading file" : "Uploading files",
        description: `Uploading ${filesToUpload.length} ${filesToUpload.length === 1 ? 'file' : 'files'}...`,
        variant: "default",
      })

      // Ask server for signed URLs
      const signedRes = await fetch("/api/files/signed-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: filesToUpload.map((f) => ({ name: f.name, size: f.size })) }),
      })

      if (!signedRes.ok) {
        console.error("Signed URL response not OK", signedRes.status)
        return { files: [] }
      }

      const { signedUrls, duplicates, error: signedError } = await signedRes.json()
      if (signedError) {
        console.error("Signed URL error", signedError)
        return { files: [] }
      }

      const supabase = createSupabaseClient()

      const uploadedFiles: BusinessFile[] = []
      let uploadErrorOccurred = false

      // Upload each file directly using signed URL
      for (const urlObj of signedUrls) {
        const file = filesToUpload.find((f) => f.name === urlObj.name)
        if (!file) continue
        const { error: uploadErr } = await supabase.storage
          .from("onboarding-context")
          .uploadToSignedUrl(urlObj.path, urlObj.token, file)
        if (uploadErr) {
          console.error("Direct upload error", uploadErr)
          uploadErrorOccurred = true
          continue
        }
        uploadedFiles.push({ name: urlObj.name, path: urlObj.path, size: urlObj.size })
      }

      if (uploadErrorOccurred) {
        toast({
          title: "Upload incomplete",
          description: "One or more files failed to upload. You can retry those files.",
          variant: "warning",
        })
      }

      const files = uploadedFiles
      // duplicates already handled
       
      // Check for duplicates and show toast if any
      if (duplicates.length > 0) {
        const duplicateCount = duplicates.length
        const totalCount = filesToUpload.length

        if (duplicateCount === totalCount) {
          // All selected files already exist – warn user
          toast({
            title: duplicateCount === 1 ? "Duplicate file" : "Duplicate files",
            description: `${duplicateCount} duplicate ${duplicateCount === 1 ? 'file was' : 'files were'} ignored.`,
            variant: "warning",
          })
        } else {
          // Some files were duplicates, some uploaded successfully
          toast({
            title: duplicateCount === 1 ? "Duplicate file" : "Duplicate files",
            description: `${duplicateCount} duplicate ${duplicateCount === 1 ? 'file was' : 'files were'} ignored.`,
            variant: "warning",
          })
        }
      }

      // No immediate processing status here – server takes care later

      return {
        files: files as BusinessFile[],
        duplicates
      }
    } catch (error) {
      console.error("File upload error:", error)
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
      return { files: [] } // Return empty files instead of throwing
    }
  }

  const onSubmit = async (data: z.infer<typeof inspirationSchema>) => {
    // Determine what files need to be uploaded (if any)
    const existingFiles = form.getValues("inspirationFiles") || []

    // Filter out new files (File objects) from existing files (BusinessFile objects)
    const newFiles: File[] = []
    const savedFiles: BusinessFile[] = []

    // Sort files by type
    existingFiles.forEach((file) => {
      if (file instanceof File) {
        newFiles.push(file)
      } else if (typeof file === "object" && "path" in file) {
        savedFiles.push(file as BusinessFile)
      }
    })

    const hasNewFiles = newFiles.length > 0
    let fileObjects: BusinessFile[] = savedFiles

    // Upload any new files first
    if (hasNewFiles) {
      try {
        const uploadResult = await uploadFiles(newFiles)

        // Check if upload succeeded (files array exists and no explicit error)
        if (!uploadResult.files && !uploadResult.duplicates?.length) {
          toast({
            title: "Upload failed",
            description: "Could not upload files. Please try again later.",
            variant: "destructive",
          })
          return
        }

        // Combine existing files with newly uploaded ones
        fileObjects = [...fileObjects, ...uploadResult.files]

        // Update form with the business file objects
        form.setValue("inspirationFiles", fileObjects, {
          shouldDirty: false,
        })
      } catch (error) {
        console.error("Error uploading files:", error)
        toast({
          title: "Upload failed",
          description: error instanceof Error ? error.message : "Please try again later.",
          variant: "destructive",
        })
        return
      }
    }

    const { error } = await updateContentFormStuff({
      ...data,
      inspirationFiles: fileObjects,
    })

    if (error) {
      toast({
        title: "Failed to update content form",
        description: error,
        variant: "destructive",
      })
      return
    }

    // Check if any actual new files were added
    const allDuplicates =
      hasNewFiles && fileObjects.length === savedFiles.length

    const onlyDuplicateUploads = hasNewFiles && allDuplicates

    // Start character creation in the background
    const { error: characterError } = await createCharacterFromOnboarding()
    if (characterError) {
      console.error("Failed to start character creation:", characterError)
      // Don't block the user flow, just log the error
      // The character creation can be retried later
    }

    setCompletedSteps((prev) => ({
      ...prev,
      contentResearch: true,
    }))

    if (!onlyDuplicateUploads) {
      const uploadedCount = fileObjects.length - savedFiles.length
      toast({
        title: uploadedCount === 1 ? "File uploaded" : "Files uploaded",
        description: `${uploadedCount} ${uploadedCount === 1 ? 'file' : 'files'} uploaded successfully and changes saved.`,
        variant: "success",
      })
    }

    toast({
      title: "Content inspiration saved",
    })
    
    onComplete()
  }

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
                        Add any websites that you want to use as inspiration for
                        your agent&apos;s content.
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          value={field.value || []}
                          onChange={field.onChange}
                          placeholder="https://www.google.com"
                          buttonText="Add website"
                          limit={6}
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
                        Add any X accounts other than your own that you want to
                        use as inspiration for your agent&apos;s content.
                      </FormLabel>
                      <FormControl>
                        <InputCollection
                          value={field.value || []}
                          onChange={field.onChange}
                          placeholder="username"
                          buttonText="Add account"
                          limit={6}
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
                      <FormLabel>
                        Upload any files that you want your agent to know about.
                      </FormLabel>
                      <FormControl>
                        <div
                          {...getRootProps()}
                          className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                            isDragActive
                              ? "border-primary bg-primary/5"
                              : "border-muted-foreground/25 hover:border-primary/50"
                          }`}
                        >
                          <input {...getInputProps()} />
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

                <div className="flex flex-col gap-2">
                  {files?.map((file, idx) => {
                    // Extract file properties based on its type
                    const fileName =
                      typeof file === "string"
                        ? file
                        : "name" in file
                          ? file.name
                          : ""
                    const fileSize =
                      typeof file === "string"
                        ? 0
                        : "size" in file
                          ? file.size
                          : 0
                    const filePath =
                      typeof file === "string"
                        ? ""
                        : "path" in file
                          ? file.path
                          : ""
                    return (
                      <FilePreview
                        key={`${fileName}_${idx}`}
                        fileName={fileName}
                        filePath={filePath}
                        fileSize={fileSize}
                        onRemove={() => handleRemoveFile(idx)}
                      />
                    )
                  })}
                </div>

                <Button type="submit" loading={form.formState.isSubmitting}>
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
