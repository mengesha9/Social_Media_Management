"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { ACCEPTED_IMAGE_TYPES, MAX_TOTAL_FILE_SIZE } from "@/schemas/create/upload-schema"
import { z } from "zod"

const fileInfoSchema = z
  .array(
    z.object({
      name: z.string(),
      size: z
        .number()
        .max(MAX_TOTAL_FILE_SIZE, `File size must be less than ${MAX_TOTAL_FILE_SIZE / 1024}KB`),
      type: z
        .string()
        .refine(
          (type) => ACCEPTED_IMAGE_TYPES.includes(type),
          `File type not accepted. Accepted types: PNG, JPEG, JPG, WEBP`,
        ),
    }),
  )

export async function validatePostFiles(
  fileInfo: {
    name: string
    size: number
    type: string
  }[],
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return {
        data: [],
        error: ["User not found"],
      }
    }

    const validatedFiles = fileInfoSchema.safeParse(fileInfo)
    if (!validatedFiles.success) {
      return {
        data: [],
        // @ts-expect-error - error.path is not typed
        error: validatedFiles.error.errors.map((error) => {
          return {
            name: error.path[0] || "Unknown",
            error: error.message,
          }
        }),
      }
    }
    const supabase = await createClient()
    const signedUrls = []
    const signedUrlsErrors = []

    for (const file of validatedFiles.data) {
      const fileSplit = file.name.split(".")
      const extension = fileSplit[1]
      const baseName = fileSplit[0]
      const fileName = `${user.id}/${baseName}-${Date.now()}.${extension}`
      const { data: signedUploadUrlData, error: signedUploadUrlError } = await supabase.storage
        .from("agent-create-files")
        .createSignedUploadUrl(fileName, {
          upsert: false,
        })

      if (signedUploadUrlError || !signedUploadUrlData) {
        console.log("Error creating signed upload URL:", signedUploadUrlError)
        signedUrlsErrors.push({
          name: file.name,
          parsedName: fileName,
          error: signedUploadUrlError?.message || "Failed to create signed URL",
        })

      } else {
        const { data: imageUploadsData, error: imageUploadsError } = await supabase.from("image_uploads")
          .insert({
            user_id: user.id,
            name: fileName,
            path: signedUploadUrlData.path,
            size: file.size,
          })
          .select()
          .single()

        if (imageUploadsError) {
          console.error("Error saving file to database:", imageUploadsError)
          signedUrlsErrors.push({
            name: file.name,
            parsedName: fileName,
            error: imageUploadsError || "Failed to save file to database",
          })
        } else {
          signedUrls.push({
            name: file.name,
            fileName,
            path: signedUploadUrlData.path,
            uploadUrl: signedUploadUrlData.signedUrl,
            token: signedUploadUrlData.token,
            id: imageUploadsData.id,
          })
        }
      }
    }
    return {
      data: signedUrls,
      error: signedUrlsErrors,
    }
  } catch (error) {
    console.error("Error validating files:", error)
    return {
      data: [],
      error: ["Error validating files. Please try again."],
    }
  }
}
