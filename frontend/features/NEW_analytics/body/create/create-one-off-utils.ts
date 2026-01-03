"use client"
import { addImageRows } from "@/mutations/agent/create/addImageRows"
import validateFiles from "@/mutations/onboarding/validateFiles"
import { createOneOffPostSchema, uploadedFileSchema } from "@/schemas/create/upload-schema"
import { toast } from "@/utils/toast"
import z from "zod"

export async function uploadImagesToSupabase(
  formValues: z.infer<typeof createOneOffPostSchema>["images"],
  agentId: string,
) {
  // Separate already-uploaded media (from media library) from new files
  const alreadyUploaded = formValues.filter((item) => !(item instanceof File))
  const newFiles = formValues.filter((item) => item instanceof File)

  // If no new files to upload, return the already-uploaded ones
  if (newFiles.length === 0) {
    return { data: formValues as z.infer<typeof uploadedFileSchema>[], error: null }
  }

  const { data, error } = await validateFiles(
    newFiles.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
    })),
    "agent-create-files",
  )
  if (error.length > 0 || data.length === 0) {
    toast({
      title: "Error validating files",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error validating files" }
  }

  const returnData: { name: string; path: string; size: number }[] = []
  for (const toUpload of data) {
    const fileToUpload = newFiles.find((file) => file.name === toUpload.name)
    if (!fileToUpload) {
      return { data: null, error: "Error uploading files" }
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
      return { data: null, error: "Error uploading files" }
    }
    const { Key } = await uploadRes.json()
    if (Key) {
      returnData.push({
        path: toUpload.path,
        name: toUpload.name,
        size: fileToUpload.size,
      })
    } else {
      continue
    }
  }

  // now add the image rows
  const { data: addData, error: addError } = await addImageRows(returnData, agentId)
  if (addError || !addData) {
    toast({
      title: "Error adding image rows",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error adding image rows" }
  }

  // Combine already-uploaded media with newly uploaded files
  const combinedData = [...(alreadyUploaded as z.infer<typeof uploadedFileSchema>[]), ...addData]
  return { data: combinedData, error: null }
}
