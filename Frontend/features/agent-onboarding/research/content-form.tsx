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
import { FileIcon, X } from "lucide-react"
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

const MAX_FILE_SIZE = 500 * 1024 * 1024 // 500MB
const ACCEPTED_FILE_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
}

export default function ContentForm({
  user,
  setCompletedSteps,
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

      if (newFiles.length !== acceptedFiles.length) {
        toast({
          title: "Some files were rejected",
          description: "Duplicate files were not added",
          variant: "destructive",
        })
        return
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

  const onSubmit = async (data: z.infer<typeof inspirationSchema>) => {
    // todo: at some point, we should compress the files, but there is a deadline so putting that off for now

    let fileObjects: BusinessFile[] = []
    if (data.inspirationFiles && data.inspirationFiles.length > 0) {
      const fileFD = new FormData()
      data.inspirationFiles?.forEach((file) => {
        if (file instanceof File) {
          fileFD.append("files", file)
        } else {
          fileFD.append("files", JSON.stringify(file))
        }
      })

      // send files to a route b/c server action body limit:
      const fileUploadRes = await fetch("/api/files", {
        method: "POST",
        body: fileFD,
      })

      if (!fileUploadRes.ok) {
        toast({
          title: "Failed to upload files",
          description: "Please try again",
          variant: "destructive",
        })
        return
      }
      fileObjects = (await fileUploadRes.json()).files as BusinessFile[]
      form.setValue("inspirationFiles", fileObjects, {
        shouldDirty: false,
      })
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
    toast({
      title: "Content updated!",
      description: "You can now move on to the next step",
    })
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

                    return (
                      <div
                        key={`${fileName}_${idx}`}
                        className="bg-accent/25 flex items-center justify-between rounded border p-1 text-sm"
                      >
                        <div className="bg-background mr-2 rounded border p-1 shadow-xs">
                          <FileIcon className="h-4 w-4" />
                        </div>
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="truncate">{fileName}</span>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2">
                          <span className="text-muted-foreground">
                            {fileSize
                              ? (fileSize / (1024 * 1024)).toFixed(2)
                              : 0}
                            Mb
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleRemoveFile(idx)
                            }}
                            type="button"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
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
