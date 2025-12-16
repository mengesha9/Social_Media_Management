"use client"
import { addVideoRows } from "@/mutations/agent/create/addVideoRows"
import validateFiles from "@/mutations/onboarding/validateFiles"
import { toast } from "@/utils/toast"

export async function uploadVideosToSupabase(videoFiles: File[], agentId: string) {
  if (videoFiles.length === 0) {
    return { data: [], error: null }
  }

  const { data, error } = await validateFiles(
    videoFiles.map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
    })),
    "agent-create-files",
  )
  if (error.length > 0 || data.length === 0) {
    const errorMessage =
      error.length > 0
        ? error.map((e: any) => `${e.name}: ${e.error}`).join(", ")
        : "No files were validated successfully"
    toast({
      title: "Error validating files",
      description: errorMessage || "Please try again.",
      variant: "destructive",
    })
    console.error("Video validation errors:", error)
    console.error(
      "Video files submitted:",
      videoFiles.map((f) => ({ name: f.name, type: f.type, size: f.size })),
    )
    return { data: null, error: errorMessage || "Error validating files" }
  }

  const returnData: { name: string; path: string; size: number; mimeType: string }[] = []
  for (const toUpload of data) {
    const fileToUpload = videoFiles.find((file) => file.name === toUpload.name)
    if (!fileToUpload) {
      console.error("[uploadVideosToSupabase] File not found in videoFiles:", toUpload.name)
      return { data: null, error: "Error uploading files: file not found" }
    }

    try {
      const uploadRes = await fetch(toUpload.signedUrl, {
        method: "PUT",
        body: fileToUpload,
        headers: {
          "Content-Type": fileToUpload.type,
          "x-upsert": "false",
        },
      })

      if (!uploadRes.ok) {
        let errorText = ""
        try {
          errorText = await uploadRes.text()
        } catch (e) {
          errorText = `Failed to read error response: ${e instanceof Error ? e.message : String(e)}`
        }

        // Log error details individually to ensure they're visible
        console.error("[uploadVideosToSupabase] Upload failed")
        console.error("  Status:", uploadRes.status)
        console.error("  Status Text:", uploadRes.statusText)
        console.error("  Error Text:", errorText || "No error message provided")
        console.error("  File Name:", toUpload?.name || "Unknown")
        console.error("  File Size:", fileToUpload?.size || "Unknown")
        console.error("  File Type:", fileToUpload?.type || "Unknown")
        console.error(
          "  Signed URL:",
          toUpload?.signedUrl ? `${toUpload.signedUrl.substring(0, 100)}...` : "No signed URL",
        )
        console.error(
          "  Full error details:",
          JSON.stringify(
            {
              status: uploadRes.status,
              statusText: uploadRes.statusText,
              error: errorText || "No error message provided",
              fileName: toUpload?.name,
              fileSize: fileToUpload?.size,
              fileType: fileToUpload?.type,
              signedUrl: toUpload?.signedUrl
                ? `${toUpload.signedUrl.substring(0, 100)}...`
                : "No signed URL",
            },
            null,
            2,
          ),
        )

        return {
          data: null,
          error: `Error uploading ${toUpload?.name || "unknown file"}: ${uploadRes.statusText}${errorText ? ` - ${errorText}` : ""}`,
        }
      }

      const responseData = await uploadRes.json().catch(() => ({}))
      const { Key } = responseData
      if (Key) {
        returnData.push({
          path: toUpload.path,
          name: toUpload.name,
          size: fileToUpload.size,
          mimeType: fileToUpload.type,
        })
      } else {
        console.warn(
          "[uploadVideosToSupabase] No Key in response, but upload succeeded. Response:",
          responseData,
        )
        // Still add the file even if Key is missing, as the upload succeeded
        returnData.push({
          path: toUpload.path,
          name: toUpload.name,
          size: fileToUpload.size,
          mimeType: fileToUpload.type,
        })
      }
    } catch (error) {
      console.error("[uploadVideosToSupabase] Upload exception:", error)
      return {
        data: null,
        error: `Error uploading ${toUpload.name}: ${error instanceof Error ? error.message : "Unknown error"}`,
      }
    }
  }

  // now add the video rows
  const { data: addData, error: addError } = await addVideoRows(returnData, agentId)
  if (addError || !addData) {
    toast({
      title: "Error adding video rows",
      description: "Please try again.",
      variant: "destructive",
    })
    return { data: null, error: "Error adding video rows" }
  }

  return { data: addData, error: null }
}
