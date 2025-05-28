import { getSignedUrlsForFiles } from "@/lib/supabase/storage"
import {
  deleteInspirationFile,
  uploadInspirationFiles,
} from "@/mutations/admin/collections/uploadFiles"
import { toast } from "@/utils/toast"
import { useEffect, useState } from "react"

interface UseFilesOptions {
  initialFiles?: string[]
  onFilesChange?: (files: string[]) => void
}

interface UseFilesReturn {
  // State
  existingFiles: string[]
  newFiles: File[]
  filesToDelete: string[]
  signedUrls: string[]
  isGeneratingSignedUrls: boolean

  // File operations
  handleDeleteExistingFile: (fileUrl: string) => void
  handleNewFileUpload: (files: FileList | null) => void
  handleDeleteNewFile: (index: number) => void
  uploadNewFiles: (files: File[]) => Promise<string[]>
  deleteOldFiles: (fileUrls: string[]) => Promise<void>

  // Utility functions
  getFileName: (url: string) => string
  getFileIconType: (fileName: string) => "image" | "video" | "file"
  isImageFile: (fileName: string) => boolean

  // Combined operations
  getFileState: () => {
    existingFiles: string[]
    newFiles: File[]
    filesToDelete: string[]
  }

  // Get display URL (signed URL if available, null if not ready)
  getDisplayUrl: (fileUrl: string, index: number) => string | null
}

export function useFiles({
  initialFiles = [],
  onFilesChange,
}: UseFilesOptions = {}): UseFilesReturn {
  const [existingFiles, setExistingFiles] = useState<string[]>(initialFiles)
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [filesToDelete, setFilesToDelete] = useState<string[]>([])
  const [signedUrls, setSignedUrls] = useState<string[]>([])
  const [isGeneratingSignedUrls, setIsGeneratingSignedUrls] = useState(false)

  // Generate signed URLs for existing files
  const generateSignedUrls = async (fileUrls: string[]) => {
    if (!fileUrls.length) return []

    setIsGeneratingSignedUrls(true)
    try {
      const result = await getSignedUrlsForFiles(fileUrls)

      if (!result.success || result.errors.length > 0) {
        console.warn("Some signed URLs failed to generate:", result.errors)
      }

      return result.signedUrls
    } catch (error) {
      console.error("Failed to generate signed URLs:", error)
      return fileUrls // Return original URLs as fallback
    } finally {
      setIsGeneratingSignedUrls(false)
    }
  }

  // Initialize files and generate signed URLs when initialFiles change
  useEffect(() => {
    if (initialFiles.length > 0) {
      setExistingFiles(initialFiles)

      // Generate signed URLs for existing files
      generateSignedUrls(initialFiles).then((urls) => {
        setSignedUrls(urls)
      })
    }
  }, [initialFiles])

  // Notify parent of file changes
  useEffect(() => {
    if (onFilesChange) {
      const currentFiles = existingFiles.filter(
        (url) => !filesToDelete.includes(url)
      )
      onFilesChange(currentFiles)
    }
  }, [existingFiles, filesToDelete, onFilesChange])

  const getFileName = (url: string) => {
    try {
      const urlObj = new URL(url)
      const pathParts = urlObj.pathname.split("/")
      return pathParts[pathParts.length - 1]
    } catch {
      return "Unknown file"
    }
  }

  const getFileIconType = (fileName: string): "image" | "video" | "file" => {
    const extension = fileName.split(".").pop()?.toLowerCase()
    if (["png", "jpg", "jpeg", "gif", "webp"].includes(extension || "")) {
      return "image"
    }
    if (
      ["mp4", "mov", "quicktime", "x-msvideo", "webm"].includes(extension || "")
    ) {
      return "video"
    }
    return "file"
  }

  const isImageFile = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toLowerCase()
    return ["png", "jpg", "jpeg", "gif", "webp"].includes(extension || "")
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

  const getFileState = () => ({
    existingFiles,
    newFiles,
    filesToDelete,
  })

  const getDisplayUrl = (fileUrl: string, index: number) => {
    // Use signed URL if available, don't fallback to public URLs that would be blocked
    const signedUrl = signedUrls[index]
    if (signedUrl) {
      return signedUrl
    }

    // If no signed URL is ready yet, return null to prevent rendering
    // until the signed URL is available
    return null
  }

  return {
    // State
    existingFiles,
    newFiles,
    filesToDelete,
    signedUrls,
    isGeneratingSignedUrls,

    // File operations
    handleDeleteExistingFile,
    handleNewFileUpload,
    handleDeleteNewFile,
    uploadNewFiles,
    deleteOldFiles,

    // Utility functions
    getFileName,
    getFileIconType,
    isImageFile,

    // Combined operations
    getFileState,
    getDisplayUrl,
  }
}
