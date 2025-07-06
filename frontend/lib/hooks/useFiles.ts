import { toast } from "@/utils/toast"
import { useCallback, useState } from "react"

interface FileRecord {
  id: string
  name: string
  path: string
  size: number
  mimeType: string
  category: string
  createdAt: string
}

interface UseFilesOptions {
  businessId?: string
  category?: string
}

interface UseFilesReturn {
  files: FileRecord[]
  isLoading: boolean

  // Actions
  uploadFiles: (files: File[]) => Promise<void>
  deleteFile: (fileId: string) => Promise<void>
  refreshFiles: () => Promise<void>
}

export function useFiles({
  businessId,
  category = "onboarding-context",
}: UseFilesOptions = {}): UseFilesReturn {
  const [files, setFiles] = useState<FileRecord[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // Fetch files from API
  const fetchFiles = useCallback(async () => {
    try {
      // Don't fetch if no businessId is provided
      if (!businessId) {
        console.error("No businessId provided")
        setFiles([])
        return
      }

      const params = new URLSearchParams()
      params.append("businessId", businessId)
      if (category) params.append("category", category)

      const response = await fetch(`/api/files?${params}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch files")
      }

      setFiles(data.files)
    } catch (error) {
      console.error("Error fetching files:", error)
      toast({
        title: "Failed to load files",
        description:
          error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    }
  }, [businessId, category])

  // Upload files
  const uploadFiles = async (filesToUpload: File[]) => {
    setIsLoading(true)

    try {
      // Check if businessId is provided
      if (!businessId) {
        throw new Error("Business ID is required for file upload")
      }

      const formData = new FormData()
      filesToUpload.forEach((file) => formData.append("files", file))

      const metadata = { businessId, category }
      formData.append("metadata", JSON.stringify(metadata))

      const response = await fetch("/api/files", {
        method: "POST",
        body: formData,
      })

      // Log the response for debugging
      if (!response.ok) {
        const text = await response.text()
        console.error("API Response:", response.status, text)
        throw new Error(`HTTP ${response.status}: ${text.substring(0, 200)}`)
      }

      const data = await response.json()

      // Refresh file list
      await fetchFiles()

      toast({
        title: "Files uploaded successfully",
        description: `${data.count} file(s) uploaded`,
        variant: "success",
      })
    } catch (error) {
      console.error("Upload error:", error)
      toast({
        title: "Upload failed",
        description:
          error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Delete a file
  const deleteFile = async (fileId: string) => {
    setIsLoading(true)

    try {
      const response = await fetch(`/api/files?fileId=${fileId}`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete file")
      }

      // Optimistically update UI
      setFiles((prev) => prev.filter((file) => file.id !== fileId))

      toast({
        title: "File deleted",
        description: "File deleted successfully",
        variant: "success",
      })
    } catch (error) {
      console.error("Delete error:", error)
      // Refresh files on error to ensure UI is in sync
      await fetchFiles()

      toast({
        title: "Delete failed",
        description:
          error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return {
    files,
    isLoading,
    uploadFiles,
    deleteFile,
    refreshFiles: fetchFiles,
  }
}
