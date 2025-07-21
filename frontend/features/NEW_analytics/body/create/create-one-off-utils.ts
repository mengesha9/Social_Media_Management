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
  const images = formValues.filter((item) => item instanceof File)
  if (images.length === 0) {
    return { data: formValues as z.infer<typeof uploadedFileSchema>[], error: null }
  }

  const { data, error } = await validateFiles(
    images.map((file) => ({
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

  const returnData: { name: string; path: string; size: number }[] = []
  for (const toUpload of data) {
    const fileToUpload = images.find((file) => file.name === toUpload.name)
    if (!fileToUpload) {
      console.error("Error uploading files: file not found", toUpload.name)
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
      console.error("Error uploading files: uploadRes not ok", toUpload.name)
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
    console.error("Error adding image rows:", addError)
    toast({
      title: "Error adding image rows",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error adding image rows" }
  }

  return { data: addData, error: null }
}
