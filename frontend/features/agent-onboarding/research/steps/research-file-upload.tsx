import React, { useEffect } from "react"
import { UseFormReturn } from "react-hook-form"
import {
  ACCEPTED_FILE_TYPES,
  MAX_FILE_COUNT,
  MAX_FILE_SIZE,
  researchReferencesSchema,
} from "@/schemas/onboarding/research-schemas"
import { z } from "zod"
import { toast } from "@/utils/toast"
import { FileRejection, useDropzone } from "react-dropzone"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import FilePreview from "@/components/custom/file-preview"
import { useResearch } from "../research-provider"
import deleteOnboardingFile from "@/mutations/onboarding/deleteOnboardingFile"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"

interface ResearchFileUploadProps {
  form: UseFormReturn<z.infer<typeof researchReferencesSchema>>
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
    return `${baseName.slice(0, cutoff)}...${extension}`
  }
  return `${baseName}.${extension}`
}

export default function ResearchFileUpload({ form }: ResearchFileUploadProps) {
  const { handleUploadFileToSupabase, uploadingFiles, fullFormData, handleInputChange } =
    useResearch()
  const files = form.watch("referenceFiles")

  const onDrop = (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    // Handle rejected files
    const errorCounts = {
      "file-too-large": 0,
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
      const currentFiles = form.getValues("referenceFiles") || []
      if (currentFiles.length + acceptedFiles.length > MAX_FILE_COUNT) {
        toast({
          title: "Too many files",
          description: `You can only add up to ${MAX_FILE_COUNT} files`,
          variant: "destructive",
        })
        return
      }
      const newFiles = acceptedFiles.filter(
        (file) =>
          !currentFiles.some((f) => {
            const fName = typeof f === "string" ? f : "name" in f ? f.name : ""
            const fSize = typeof f === "string" ? 0 : "size" in f ? f.size : 0
            return fName === file.name && fSize === file.size
          }),
      )

      if (newFiles.length === 0) {
        errorCounts["duplicates"] += acceptedFiles.length
      } else if (newFiles.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newFiles.length
        errorCounts["duplicates"] += duplicateCount
      }

      if (newFiles.length > 0) {
        handleUploadFileToSupabase(newFiles)
      }

      form.setValue("referenceFiles", [...currentFiles, ...newFiles] as any, {
        shouldDirty: true,
      })
    }
    const errorCountSum = Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0)
    
    // Handle duplicates separately with a warning toast
    if (errorCounts["duplicates"] > 0) {
      toast({
        title: "Duplicate files detected",
        variant: "warning",
        description: (
          <span className="text-xs">
            {errorCounts["duplicates"]} file{errorCounts["duplicates"] === 1 ? " was" : "s were"} already uploaded and {errorCounts["duplicates"] === 1 ? "has" : "have"} been skipped.
          </span>
        ),
      })
    }
    
    // Handle other errors with destructive toast (excluding duplicates)
    const otherErrorCount = errorCountSum - errorCounts["duplicates"]
    if (otherErrorCount > 0) {
      toast({
        title: "File upload error",
        variant: "destructive",
        description: (
          <span className="flex flex-col text-xs">
            {errorCounts["file-too-large"] > 0 && (
              <span>
                {errorCounts["file-too-large"]} file
                {errorCounts["file-too-large"] === 1 ? " was too large" : " s were too large"}
              </span>
            )}
            {errorCounts["file-not-supported"] > 0 && (
              <span>
                {errorCounts["file-not-supported"]} file
                {errorCounts["file-not-supported"] === 1
                  ? " was not supported"
                  : " s were not supported"}
              </span>
            )}
            {errorCounts["other"] > 0 && (
              <span>
                {errorCounts["other"]} file
                {errorCounts["other"] === 1
                  ? " was rejected for other reasons"
                  : " s were rejected for other reasons"}
              </span>
            )}
          </span>
        ),
      })
    }
  }

  const handleRemoveFile = async (idx: number) => {
    const file = files[idx]
    const fileInFullData = fullFormData.referenceFiles.find((f) => f.name === file.name)

    if (fileInFullData && !(fileInFullData instanceof File)) {
      const { error } = await deleteOnboardingFile(fileInFullData.path)
      if (error) {
        toast({
          title: "Error deleting file",
          description: error.message,
          variant: "destructive",
        })
      }
      handleInputChange(
        fullFormData.referenceFiles.filter((_, i) => i !== idx) as any,
        "referenceFiles",
      )
    }

    const currentFiles = form.getValues("referenceFiles") || []
    const updatedFiles = currentFiles.filter((_, i) => i !== idx)
    form.setValue("referenceFiles", updatedFiles as any, {
      shouldDirty: true,
    })
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_FILE_TYPES,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  })

  return (
    <div className="flex flex-col gap-2">
      <FormField
        control={form.control}
        name="referenceFiles"
        render={() => (
          <FormItem>
            <FormLabel className="flex items-start md:min-h-[2rem] sm:min-h-[2rem]">
              Upload any files that you want your Persona to know about.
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
                    Accepted files: PDF, TXT, DOCX (max {(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)}MB
                    each, up to {MAX_FILE_COUNT} files)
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
          const fileName = typeof file === "string" ? file : "name" in file ? file.name : ""
          const fileSize = typeof file === "string" ? 0 : "size" in file ? file.size : 0
          const filePath = typeof file === "string" ? "" : "path" in file ? file.path : ""
          return (
            <FilePreview
              key={`${fileName}_${idx}`}
              fileName={formatFileName(fileName, 25)}
              isUploading={uploadingFiles.includes(fileName)}
              filePath={filePath}
              fileSize={formatFileSize(fileSize)}
              onRemove={() => handleRemoveFile(idx)}
            />
          )
        })}
      </div>
    </div>
  )
}
