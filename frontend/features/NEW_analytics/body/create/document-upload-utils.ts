"use client"
import { addDocumentRows } from "@/mutations/agent/create/addDocumentRows"
import validateFiles from "@/mutations/onboarding/validateFiles"
import { toast } from "@/utils/toast"

export async function uploadDocumentsToSupabase(
  documents: File[],
  agentId: string,
) {
  if (documents.length === 0) {
    return { data: [], error: null }
  }

  const { data, error } = await validateFiles(
    documents.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
    })),
    "agent-create-files",
  )
  
  if (error.length > 0 || data.length === 0) {
    console.error("Error validating files:", error)
    toast({
      title: "Error validating files",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error validating files" }
  }

  const returnData: { name: string; path: string; size: number; mimeType: string }[] = []
  
  for (const toUpload of data) {
    const fileToUpload = documents.find((file) => file.name === toUpload.name)
    if (!fileToUpload) {
      console.error("Error uploading documents: file not found", toUpload.name)
      return { data: null, error: "Error uploading documents" }
    }
    
    const uploadRes = await fetch(toUpload.signedUrl, {
      method: "PUT",
      body: fileToUpload,
      headers: {
        "Content-Type": fileToUpload.type,
        "x-upsert": "false",
      },
    })

    if (!uploadRes.ok) {
      console.error("Error uploading documents: uploadRes not ok", toUpload.name)
      return { data: null, error: "Error uploading documents" }
    }
    
    const { Key } = await uploadRes.json()
    if (Key) {
      returnData.push({
        path: toUpload.path,
        name: toUpload.name,
        size: fileToUpload.size,
        mimeType: fileToUpload.type,
      })
    } else {
      continue
    }
  }

  // Add the document rows to the database
  const { data: addData, error: addError } = await addDocumentRows(returnData, agentId)
  if (addError || !addData) {
    console.error("Error adding document rows:", addError)
    toast({
      title: "Error adding document rows",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error adding document rows" }
  }

  return { data: addData, error: null }
}