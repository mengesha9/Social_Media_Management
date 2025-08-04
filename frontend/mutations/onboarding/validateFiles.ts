"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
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

// Combined schema for agent-create-files bucket (supports both images and documents)
const ACCEPTED_DOCUMENT_TYPES = ["application/pdf", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]
const MAX_DOCUMENT_SIZE = 250 * 1024 * 1024 // 250MB
const COMBINED_AGENT_TYPES = [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_DOCUMENT_TYPES]

const agentFilesSchema = z.array(
  z.object({
    name: z.string(),
    size: z.number().refine((size) => {
      // Images: 5MB limit, Documents: 250MB limit
      return size <= MAX_DOCUMENT_SIZE
    }, `File size must be less than ${MAX_DOCUMENT_SIZE / (1024 * 1024)}MB`),
    type: z
      .string()
      .refine(
        (type) => COMBINED_AGENT_TYPES.includes(type),
        `File type not accepted. Accepted types: ${COMBINED_AGENT_TYPES.join(", ")}`,
      ),
  }),
)

export default async function validateFiles(
  fileInfo: {
    name: string
    size: number
    type: string
  }[],
  bucket: "onboarding-research-files" | "agent-create-files" = "onboarding-research-files",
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
    if (bucket === "agent-create-files") {
      validatedFiles = agentFilesSchema.safeParse(fileInfo)
      if (!validatedFiles.success) {
        console.error("Error validating files:", validatedFiles.error)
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
        console.error("Error validating files:", validatedFiles.error)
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

    const supabase = await createClient()
    const signedUrls = []
    const signedUrlsErrors = []

    for (const file of validatedFiles.data) {
      const fileSplit = file.name.split(".")
      if (fileSplit.length !== 2) {
        signedUrlsErrors.push({
          name: file.name,
          error: "File must have a valid extension",
        })
        continue
      }
      const extension = fileSplit[1]
      const baseName = fileSplit[0]
      const fileName = `${user.id}/${baseName}-${Date.now()}.${extension}`
      const { data: signedUrlData, error: signedUrlError } = await supabase.storage
        .from(bucket)
        .createSignedUploadUrl(fileName, {
          upsert: false,
        })
      if (signedUrlError || !signedUrlData) {
        signedUrlsErrors.push({
          name: file.name,
          parsedName: fileName,
          error: signedUrlError,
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
    console.error("Error validating files:", error)
    return {
      data: [],
      error: ["Error validating files. Please try again."],
    }
  }
}
