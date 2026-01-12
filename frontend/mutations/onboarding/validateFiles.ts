"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import { ACCEPTED_IMAGE_TYPES, MAX_SINGLE_FILE_SIZE } from "@/schemas/create/upload-schema"
import {
  ACCEPTED_FILE_TYPES,
  MAX_FILE_COUNT,
  MAX_FILE_SIZE,
} from "@/schemas/onboarding/research-schemas"
import { z } from "zod"

const fileInfoSchema = z
  .array(
    z.object({
      name: z.string(),
      size: z
        .number()
        .max(MAX_FILE_SIZE, `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`),
      type: z
        .string()
        .refine(
          (type) => Object.keys(ACCEPTED_FILE_TYPES).includes(type),
          `File type not accepted. Accepted types: ${Object.keys(ACCEPTED_FILE_TYPES).join(", ")}`,
        ),
    }),
  )
  .max(MAX_FILE_COUNT, `Maximum ${MAX_FILE_COUNT} files allowed`)

const imageSchema = z.array(
  z.object({
    name: z.string(),
    size: z
      .number()
      .max(
        MAX_SINGLE_FILE_SIZE,
        `File size must be less than ${MAX_SINGLE_FILE_SIZE / (1024 * 1024)}MB`,
      ),
    type: z
      .string()
      .refine(
        (type) => ACCEPTED_IMAGE_TYPES.includes(type),
        `File type not accepted. Accepted types: ${ACCEPTED_IMAGE_TYPES.join(", ")}`,
      ),
  }),
)

// Combined schema for agent-create-files bucket (supports images, documents, and videos)
const ACCEPTED_DOCUMENT_TYPES = [
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]
const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime", // MOV
  "video/x-quicktime", // Alternative MOV MIME type
  "video/webm",
  "video/x-msvideo", // AVI
  "video/avi", // Alternative AVI MIME type
  "video/mpeg",
  "video/3gpp",
]
const MAX_DOCUMENT_SIZE = 250 * 1024 * 1024 // 250MB
const MAX_VIDEO_SIZE = 5 * 1024 * 1024 * 1024 // 5GB
const COMBINED_AGENT_TYPES = [
  ...ACCEPTED_IMAGE_TYPES,
  ...ACCEPTED_DOCUMENT_TYPES,
  ...ACCEPTED_VIDEO_TYPES,
]

const agentFilesSchema = z
  .array(
    z.object({
      name: z.string(),
      size: z.number(),
      type: z.string(),
    }),
  )
  .superRefine((files, ctx) => {
    files.forEach((file, index) => {
      // Get file extension as fallback if MIME type is missing or invalid
      const fileName = file.name.toLowerCase()
      const extension = fileName.split(".").pop() || ""

      // Map extensions to MIME types for fallback
      const extensionToMimeType: Record<string, string> = {
        mp4: "video/mp4",
        mov: "video/quicktime",
        webm: "video/webm",
        avi: "video/x-msvideo",
        mpeg: "video/mpeg",
        mpg: "video/mpeg",
        "3gp": "video/3gpp",
      }

      // Determine the validated MIME type to use
      // First check if file.type is in accepted types
      // If not, try extension-based fallback
      let validatedMimeType: string | null = null
      if (file.type && COMBINED_AGENT_TYPES.includes(file.type)) {
        validatedMimeType = file.type
      } else if (
        extension &&
        extensionToMimeType[extension] &&
        COMBINED_AGENT_TYPES.includes(extensionToMimeType[extension])
      ) {
        validatedMimeType = extensionToMimeType[extension]
      }

      // Validate file type
      if (!validatedMimeType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "type"],
          message: `File type "${file.type || "unknown"}" not accepted. Accepted types: ${COMBINED_AGENT_TYPES.join(", ")}`,
        })
        return
      }

      if (ACCEPTED_IMAGE_TYPES.includes(validatedMimeType)) {
        if (file.size > MAX_SINGLE_FILE_SIZE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "size"],
            message: `File size must be less than ${MAX_SINGLE_FILE_SIZE / (1024 * 1024)}MB`,
          })
        }
      } else if (ACCEPTED_VIDEO_TYPES.includes(validatedMimeType)) {
        if (file.size > MAX_VIDEO_SIZE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "size"],
            message: `File size must be less than ${MAX_VIDEO_SIZE / (1024 * 1024 * 1024)}GB`,
          })
        }
      } else {
        // Document types
        if (file.size > MAX_DOCUMENT_SIZE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "size"],
            message: `File size must be less than ${MAX_DOCUMENT_SIZE / (1024 * 1024)}MB`,
          })
        }
      }
    })
  })

export default async function validateFiles(
  fileInfo: {
    name: string
    size: number
    type: string
  }[],
  bucket:
    | "onboarding-research-files"
    | "agent-create-files"
    | "user-media" = "onboarding-research-files",
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return {
        data: [],
        error: ["User not found"],
      }
    }

    let validatedFiles
    // so messy but tryna get this done w/out breaking onboarding
    if (bucket === "agent-create-files" || bucket === "user-media") {
      console.log("[validateFiles] Validating for agent-create-files bucket")
      console.log(
        "[validateFiles] Files to validate:",
        fileInfo.map((f) => ({ name: f.name, type: f.type, size: f.size })),
      )
      console.log("[validateFiles] COMBINED_AGENT_TYPES:", COMBINED_AGENT_TYPES)
      validatedFiles = agentFilesSchema.safeParse(fileInfo)
      if (!validatedFiles.success) {
        console.error(
          "[validateFiles] Validation failed:",
          JSON.stringify(validatedFiles.error.issues, null, 2),
        )
        console.error(
          "[validateFiles] Error details:",
          validatedFiles.error.issues.map((issue) => ({
            path: issue.path,
            message: issue.message,
            code: issue.code,
          })),
        )
        return {
          data: [],
          error: validatedFiles.error.issues.map((issue) => {
            return {
              name: issue.path[0] || "Unknown",
              error: issue.message,
            }
          }),
        }
      }
    } else if (bucket === "onboarding-research-files") {
      validatedFiles = fileInfoSchema.safeParse(fileInfo)
      if (!validatedFiles.success) {
        return {
          data: [],
          error: validatedFiles.error.issues.map((issue) => {
            return {
              name: issue.path[0] || "Unknown",
              error: issue.message,
            }
          }),
        }
      }
    } else {
      return {
        data: [],
        error: ["Invalid bucket"],
      }
    }

    const { supabase: adminSupabase, error: adminError } = await createAdminClient()
    if (adminError || !adminSupabase) {
      return {
        data: [],
        error: ["Failed to create admin client"],
      }
    }

    const signedUrls = []
    const signedUrlsErrors = []

    for (const file of validatedFiles.data) {
      const lastDotIndex = file.name.lastIndexOf(".")
      if (lastDotIndex === -1 || lastDotIndex === 0 || lastDotIndex === file.name.length - 1) {
        signedUrlsErrors.push({
          name: file.name,
          error: "File must have a valid extension",
        })
        continue
      }
      const extension = file.name.substring(lastDotIndex + 1)
      const baseName = file.name.substring(0, lastDotIndex)
      const fileName = `${user.id}/${baseName}-${Date.now()}.${extension}`
      const { data: signedUrlData, error: signedUrlError } = await adminSupabase.storage
        .from(bucket)
        .createSignedUploadUrl(fileName, {
          upsert: false,
        })
      if (signedUrlError || !signedUrlData) {
        signedUrlsErrors.push({
          name: file.name,
          parsedName: fileName,
          error: signedUrlError?.message || "Failed to create signed URL",
        })
      } else {
        signedUrls.push({
          name: file.name,
          fileName,
          path: signedUrlData.path,
          signedUrl: signedUrlData.signedUrl,
          token: signedUrlData.token,
        })
      }
    }
    return {
      data: signedUrls,
      error: signedUrlsErrors,
    }
  } catch (error) {
    return {
      data: [],
      error: ["Error validating files. Please try again."],
    }
  }
}
