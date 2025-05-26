"use client"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import InputCollection from "@/features/build/interface/steps/inputs/input-collection"
import { useFiles } from "@/lib/hooks/useFiles"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { FileIcon, ImageIcon, UploadIcon, VideoIcon, X } from "lucide-react"
import Image from "next/image"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { SectionCard } from "./section-card"

export const inspirationSchema = z.object({
  inspirationWebsites: z.array(z.string()).min(1),
  inspirationAccounts: z.array(z.string()).min(1),
  inspirationFiles: z.array(z.string()),
})

type FormValues = z.infer<typeof inspirationSchema>

export function PublicInspirationForm() {
  const [isLoading, setIsLoading] = useState(false)

  const { handleStepOneCompleted, submitWeekOneData, weekOneData } =
    useOnboarding()

  const {
    existingFiles,
    newFiles,
    filesToDelete,
    isGeneratingSignedUrls,
    handleDeleteExistingFile,
    handleNewFileUpload,
    handleDeleteNewFile,
    uploadNewFiles,
    deleteOldFiles,
    getFileName,
    getFileIconType,
    isImageFile,
    getDisplayUrl,
  } = useFiles({
    initialFiles: weekOneData?.inspirationFiles || [],
  })

  const form = useForm<FormValues>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      inspirationWebsites: weekOneData?.inspirationWebsites || [],
      inspirationAccounts: weekOneData?.inspirationAccounts || [],
      inspirationFiles: weekOneData?.inspirationFiles || [],
    },
  })

  const getFileIcon = (fileName: string) => {
    const iconType = getFileIconType(fileName)
    switch (iconType) {
      case "image":
        return <ImageIcon className="h-4 w-4" />
      case "video":
        return <VideoIcon className="h-4 w-4" />
      default:
        return <FileIcon className="h-4 w-4" />
    }
  }

  const onSubmit = async (data: FormValues) => {
    setIsLoading(true)

    try {
      // Delete files marked for deletion
      if (filesToDelete.length > 0) {
        await deleteOldFiles(filesToDelete)
      }

      // Upload new files
      const newFileUrls = await uploadNewFiles(newFiles)

      console.log("newFileUrls: ", newFileUrls)

      // Combine existing files (that weren't deleted) with new file URLs
      const finalFileUrls = [...existingFiles, ...newFileUrls]

      // Submit all data including file URLs
      await submitWeekOneData({
        inspirationWebsites: data.inspirationWebsites,
        inspirationAccounts: data.inspirationAccounts,
        inspirationFiles: finalFileUrls,
      })

      handleStepOneCompleted("publicInspiration", true)

      toast({
        title: "Files updated successfully",
        description: `${finalFileUrls.length} file(s) in your inspiration collection`,
      })
    } catch (error) {
      console.error("Submit error:", error)
      toast({
        title: "Failed to submit",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <Form {...form}>
          <form
            id="inspirationForm"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="inspirationWebsites"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>
                    What websites do you want to use as inspiration for your
                    content?
                  </FormLabel>
                  <FormControl>
                    <InputCollection
                      field={field}
                      placeholder="Enter public inspiration"
                      buttonText="Add Public Inspiration"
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
                <FormItem className="space-y-2">
                  <FormLabel>
                    What accounts do you want to use as inspiration for your
                    content?
                  </FormLabel>
                  <FormControl>
                    <InputCollection
                      field={field}
                      placeholder="Enter their account (e.g. elonmusk)"
                      buttonText="Add Account Inspiration"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="space-y-2">
              <FormLabel>Upload files with additional inspiration</FormLabel>

              {/* Existing Files */}
              {existingFiles.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">
                    Current files:{" "}
                    {isGeneratingSignedUrls && "(Loading images...)"}
                  </p>
                  <div className="grid gap-2">
                    {existingFiles.map((fileUrl: string, index: number) => {
                      const fileName = getFileName(fileUrl)
                      const isImage = isImageFile(fileName)
                      const displayUrl = getDisplayUrl(fileUrl, index)

                      return (
                        <div
                          key={index}
                          className="rounded-md border border-gray-200 p-3"
                        >
                          {isImage ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {getFileIcon(fileName)}
                                  <span className="truncate text-sm text-gray-700">
                                    {fileName}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteExistingFile(fileUrl)
                                  }
                                  className="text-red-500 hover:text-red-700"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                              <div className="flex justify-center">
                                {displayUrl ? (
                                  <div className="group relative flex h-48 w-full items-center justify-center overflow-hidden rounded-md bg-gray-100">
                                    <Image
                                      src={displayUrl}
                                      alt={fileName}
                                      className="h-full w-full rounded-md object-cover transition-transform duration-300 group-hover:scale-95"
                                      width={1000}
                                      height={1000}
                                    />
                                    <div className="bg-gray absolute inset-0 flex items-center justify-center rounded-md opacity-0 transition-opacity duration-300 group-hover:opacity-5" />
                                  </div>
                                ) : (
                                  <div className="flex h-48 items-center justify-center rounded-md bg-gray-100">
                                    <p className="text-sm text-gray-500">
                                      Loading image...
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {getFileIcon(fileName)}
                                <span className="truncate text-sm text-gray-700">
                                  {fileName}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteExistingFile(fileUrl)
                                }
                                className="text-red-500 hover:text-red-700"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* New Files */}
              {newFiles.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-700">
                    Files to upload:
                  </p>
                  <div className="grid gap-2">
                    {newFiles.map((file: File, index: number) => {
                      const isImage = isImageFile(file.name)
                      const fileUrl = isImage ? URL.createObjectURL(file) : null

                      return (
                        <div
                          key={index}
                          className="rounded-md border border-green-200 bg-green-50 p-3"
                        >
                          {isImage && fileUrl ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {getFileIcon(file.name)}
                                  <span className="truncate text-sm text-gray-700">
                                    {file.name}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNewFile(index)}
                                  className="text-red-500 hover:text-red-700"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                              <div className="flex justify-center">
                                <div className="group relative flex h-48 w-full items-center justify-center overflow-hidden rounded-md bg-gray-100">
                                  <Image
                                    src={fileUrl}
                                    alt={file.name}
                                    className="h-full w-full rounded-md object-cover transition-transform duration-300 group-hover:scale-95"
                                    width={1000}
                                    height={1000}
                                  />
                                  <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black opacity-0 transition-opacity duration-300 group-hover:opacity-5" />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {getFileIcon(file.name)}
                                <span className="truncate text-sm text-gray-700">
                                  {file.name}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteNewFile(index)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Upload Area */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="fileUpload"
                  className="flex h-fit cursor-pointer items-center justify-center gap-2 rounded-md border border-gray-200 p-2 py-4 transition-all duration-300 hover:bg-gray-50/50 hover:shadow-xs"
                >
                  <div className="flex flex-col items-center justify-center gap-4">
                    <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 p-4">
                      <UploadIcon className="h-6 w-6 text-gray-800" />
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <div className="text-base font-semibold text-gray-900">
                        Upload more files
                      </div>
                      <p className="text-sm text-gray-500">
                        Drag and drop your CSV, PNG, JPG or PDF files, or click
                        to browse
                      </p>
                      <p className="text-xs text-gray-400">
                        Maximum file size: 2MB
                      </p>
                    </div>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    multiple
                    accept=".png,.jpg,.jpeg,.pdf,.csv,.mp4,.mov,.quicktime,.x-msvideo,.webm"
                    onChange={(e) => handleNewFileUpload(e.target.files)}
                    id="fileUpload"
                  />
                </label>
              </div>
            </div>
          </form>
        </Form>
      </SectionCard>
      <div className="flex justify-end">
        <Button type="submit" form="inspirationForm" disabled={isLoading}>
          {isLoading ? "Submitting..." : "Submit"}
        </Button>
      </div>
    </div>
  )
}
