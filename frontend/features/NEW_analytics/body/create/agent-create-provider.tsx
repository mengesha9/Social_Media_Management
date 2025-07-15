import { createContext, useContext, useState, useRef } from "react"
import { contextAndImageSchema, MAX_TOTAL_FILE_SIZE } from "../../../../schemas/create/upload-schema"
import { useForm, UseFormReturn } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "@/utils/toast"
import { validatePostFiles } from "@/mutations/agent/create/validatePostFiles"
import { generateSummary } from "@/mutations/agent/create/generateSummary"

type AgentCreateContextType = {
    form: UseFormReturn<z.infer<typeof contextAndImageSchema>>
    imageFiles: File[]
    imagePreviews: string[]
    uploadingFiles: string[]
    totalFileSize: number
    addImageFile: (event: React.ChangeEvent<HTMLInputElement>) => void
    removeImageFile: (index: number) => void
    handleUploadFileToSupabase: (files: File[]) => Promise<void>
    uploadedFiles: {id: string, name: string, path: string, size: number}[]
}

export function AgentCreateProvider({ children }: { children: React.ReactNode }) {
    const [uploadingFiles, setUploadingFiles] = useState<string[]>([])
    const [imageFiles, setImageFiles] = useState<File[]>([])
    const [uploadedFiles, setUploadedFiles] = useState<{id: string, name: string, path: string, size: number}[]>([])
    const [imagePreviews, setImagePreviews] = useState<string[]>([])
    
    const form = useForm({
        resolver: zodResolver(contextAndImageSchema),
        defaultValues: {
            context: "",
            imageFiles: [],
        },
    })
    
    const totalFileSize = imageFiles.reduce((total, file) => total + file.size, 0)

    const handleUploadFileToSupabase = async (files: File[]) => {
        setUploadingFiles((prev) => [...prev, ...files.map((file) => file.name)])
        const { data, error } = await validatePostFiles(
          files.map((file) => ({
            name: file.name,
            size: file.size,
            type: file.type,
          }))
        )
        if (error?.length > 0 || data.length === 0) {
          console.log("Error validating files:", error)
          toast({
            title: "Error validating files",
            description: "Please try again.",
            variant: "destructive",
          })
          setUploadingFiles(
            (prev) => prev.filter(
              (file) => !files.map((f) => f.name).includes(file)
            )
          )
          return
        }
        const errors = []
        const uploadedFiles = []
        for (const toUpload of data) {
          const fileToUpload = files.find((file) => file.name === toUpload.name)
          if (!fileToUpload) {
            errors.push({
              name: toUpload.name,
              error: "File not found",
            })
            setUploadingFiles(
              (prev) => prev.filter((file) => file !== toUpload.name)
            )
            continue
          }
          const uploadRes = await fetch(toUpload.uploadUrl, {
            method: "PUT",
            body: fileToUpload,
            headers: {
              "Content-Type": fileToUpload.type,
              "x-upsert": "false",
            },
          })
          const { data: aiSummaryData, error: aiSummaryError } = await generateSummary(toUpload.id, toUpload.fileName)
          if (aiSummaryError) {
            console.error("Error generating summary:", aiSummaryError)
          } else {
            console.log("Summary generated:", aiSummaryData)
          }
  
          console.log("Upload response:", uploadRes)
          if (!uploadRes.ok) {
            errors.push({
              name: toUpload.name,
              error: "Failed to upload file",
            })
            setUploadingFiles(
              (prev) => prev.filter((file) => file !== toUpload.name)
            )
            continue
          }
          uploadedFiles.push({
            id: toUpload.id,
            name: toUpload.name,
            path: toUpload.path,
            size: fileToUpload.size,
          })
          setUploadedFiles((prev) => [...prev, toUpload.id])
          setUploadingFiles((prev) => prev.filter((file) => file !== toUpload.name))
        }
        if (errors.length > 0) {
          console.log("Errors uploading files:", errors)
          toast({
            title: "Error uploading some files",
            description: "Please try again.",
            variant: "destructive",
          })
        }
      }

    const addImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
        console.log('addImageFile')
        const files = Array.from(event.target.files || [])
        const acceptedFiles: File[] = []
        let currentTotalSize = totalFileSize
        
        for (const file of files) {
            if (currentTotalSize + file.size <= MAX_TOTAL_FILE_SIZE) {
                acceptedFiles.push(file)
                currentTotalSize += file.size
            } else {
                break
            }
        }
        
        if (acceptedFiles.length === 0) {
            toast({
                title: "No files added",
                description: `All files would exceed the total size limit of ${MAX_TOTAL_FILE_SIZE / 1024}kb.`,
                variant: "destructive",
            })
            return
        }
        
        if (acceptedFiles.length < files.length) {
            toast({
                title: "Some files skipped",
                description: `${files.length - acceptedFiles.length} files were skipped to stay under the ${MAX_TOTAL_FILE_SIZE / 1024}kb limit.`,
                variant: "default",
            })
        }
        
        const newFiles = [...imageFiles, ...acceptedFiles]
        
        form.setValue("imageFiles", newFiles)
        const validationResult = await form.trigger("imageFiles")
        
        if (!validationResult) {
            toast({
                title: "File validation failed",
                description: "Please check file types.",
                variant: "destructive",
            })
            return
        }
        
        setImageFiles(newFiles)
        
        acceptedFiles.forEach(file => {
            const reader = new FileReader()
            reader.onload = (e) => {
                setImagePreviews(prev => [...prev, e.target?.result as string])
            }
            reader.readAsDataURL(file)
        })
        
        if (acceptedFiles.length > 0) {
            await handleUploadFileToSupabase(acceptedFiles)
        }
    }

    const removeImageFile = (index: number) => {
        const newFiles = imageFiles.filter((_, i) => i !== index)
        const newPreviews = imagePreviews.filter((_, i) => i !== index)
        setImageFiles(newFiles)
        setImagePreviews(newPreviews)
        form.setValue("imageFiles", newFiles)
        form.trigger("imageFiles")
    }

      return (
        <AgentCreateContext.Provider value={{ 
            form, 
            imageFiles,
            imagePreviews,
            uploadingFiles,
            totalFileSize,
            addImageFile,
            removeImageFile,
            handleUploadFileToSupabase,
            uploadedFiles,
        }}>
            {children}
        </AgentCreateContext.Provider>
    )
}

const AgentCreateContext = createContext<AgentCreateContextType | null>(null)

export function useAgentCreate() {
    const context = useContext(AgentCreateContext)
    if (!context) {
      throw new Error("useAgentCreate must be used within a AgentCreateProvider")
    }
    return context
  }