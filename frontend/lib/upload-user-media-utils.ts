"use client"
import validateFiles from "@/mutations/onboarding/validateFiles"
import { addUserMediaRows } from "@/mutations/user/addUserMediaRows"
import { toast } from "@/utils/toast"

export async function uploadUserMediaFiles(files: File[]) {
  if (files.length === 0) {
    return { data: [], error: null }
  }

  const { data, error } = await validateFiles(
    files.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
    })),
    "user-media",
  )

  if (error.length > 0 || data.length === 0) {
    // Extract error message - error can be string[] or {name, error}[]
    let errorMessage = "Please try again."
    if (error.length > 0) {
      const firstError = error[0]
      if (typeof firstError === "string") {
        errorMessage = firstError
      } else if (firstError && typeof firstError === "object" && "error" in firstError) {
        errorMessage = firstError.error
      }
    }
    toast({
      title: "Error validating files",
      description: errorMessage,
      variant: "destructive",
    })
    return { data: null, error: errorMessage }
  }

  const returnData: { name: string; path: string; size: number; mimeType: string }[] = []

  for (const toUpload of data) {
    const fileToUpload = files.find((file) => file.name === toUpload.name)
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

    const responseText = await uploadRes.text()
    let responseData
    try {
      responseData = JSON.parse(responseText)
    } catch (e) {
      // If parsing fails, assume upload was successful and use the path from toUpload
      returnData.push({
        path: toUpload.path,
        name: toUpload.name,
        size: fileToUpload.size,
        mimeType: fileToUpload.type,
      })
      continue
    }

    const { Key } = responseData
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

  // Add the media rows to the database
  const { data: addData, error: addError } = await addUserMediaRows(returnData)

  if (addError || !addData) {
    toast({
      title: "Error adding media rows",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error adding media rows" }
  }

  return { data: addData, error: null }
}
