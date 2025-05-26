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
import {
  deleteInspirationFile,
  uploadInspirationFiles,
} from "@/mutations/admin/collections/uploadFiles"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { FileIcon, ImageIcon, UploadIcon, VideoIcon, X } from "lucide-react"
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
  const [existingFiles, setExistingFiles] = useState<string[]>([])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [filesToDelete, setFilesToDelete] = useState<string[]>([])

  const { handleStepOneCompleted, submitWeekOneData, weekOneData } =
    useOnboarding()

  const form = useForm<FormValues>({
    resolver: zodResolver(inspirationSchema),
    defaultValues: {
      inspirationWebsites: weekOneData?.inspirationWebsites || [],
      inspirationAccounts: weekOneData?.inspirationAccounts || [],
      inspirationFiles: weekOneData?.inspirationFiles || [],
    },
  })

  // Initialize existing files
  useState(() => {
    if (weekOneData?.inspirationFiles) {
      setExistingFiles(weekOneData.inspirationFiles)
    }
  })

  const getFileName = (url: string) => {
    try {
      const urlObj = new URL(url)
      const pathParts = urlObj.pathname.split("/")
      return pathParts[pathParts.length - 1]
    } catch {
      return "Unknown file"
    }
  }

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toLowerCase()
    if (["png", "jpg", "jpeg", "gif", "webp"].includes(extension || "")) {
      return <ImageIcon className="h-4 w-4" />
    }
    if (
      ["mp4", "mov", "quicktime", "x-msvideo", "webm"].includes(extension || "")
    ) {
      return <VideoIcon className="h-4 w-4" />
    }
    return <FileIcon className="h-4 w-4" />
  }

  const handleDeleteExistingFile = (fileUrl: string) => {
    setExistingFiles((prev) => prev.filter((url) => url !== fileUrl))
    setFilesToDelete((prev) => [...prev, fileUrl])
  }

  const handleNewFileUpload = (files: FileList | null) => {
    if (!files) return
    const fileArray = Array.from(files)
    setNewFiles((prev) => [...prev, ...fileArray])
  }

  const handleDeleteNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const uploadNewFiles = async (files: File[]): Promise<string[]> => {
    if (!files.length) return []

    const formData = new FormData()
    files.forEach((file) => formData.append("files", file))

    try {
      const result = await uploadInspirationFiles(formData)

      if (!result.success) {
        throw new Error(result.errors.join(", ") || "Upload failed")
      }

      return result.urls
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload failed",
        description:
          error instanceof Error ? error.message : "Failed to upload files",
        variant: "destructive",
      })
      return []
    }
  }

  const deleteOldFiles = async (fileUrls: string[]) => {
    const deletePromises = fileUrls.map(async (fileUrl) => {
      try {
        const result = await deleteInspirationFile(fileUrl)
        if (!result.success) {
          console.error(`Failed to delete file: ${fileUrl}`, result.error)
        }
        return result.success
      } catch (error) {
        console.error(`Error deleting file: ${fileUrl}`, error)
        return false
      }
    })

    await Promise.all(deletePromises)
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
                    Current files:
                  </p>
                  <div className="grid gap-2">
                    {existingFiles.map((fileUrl, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded-md border border-gray-200 p-3"
                      >
                        <div className="flex items-center gap-2">
                          {getFileIcon(getFileName(fileUrl))}
                          <span className="truncate text-sm text-gray-700">
                            {getFileName(fileUrl)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteExistingFile(fileUrl)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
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
                    {newFiles.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between rounded-md border border-green-200 bg-green-50 p-3"
                      >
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
                    ))}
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
