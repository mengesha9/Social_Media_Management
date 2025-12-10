import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { UserInfo } from "@/types/user"
import * as Sentry from "@sentry/nextjs"
import { type BusinessFile } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

type UploadedFile = {
  name: string
  path: string
  size: number
  isImage?: boolean
}

const isImageFile = (fileName: string): boolean => {
  const extension = fileName.toLowerCase().split(".").pop() || ""
  return ["png", "jpg", "jpeg", "gif"].includes(extension)
}

const fileSchema = z
  .array(
    z.union([
      z
        .instanceof(File)
        .refine((file) => file.size <= 500 * 1024 * 1024, "File must be 500MB or less")
        .refine(
          (file) =>
            [".pdf", ".txt", ".docx", ".png", ".jpg", ".jpeg", ".gif"].some((ext) =>
              file.name.toLowerCase().endsWith(ext),
            ),
          "File must be PDF, TXT, DOCX, PNG, JPG, JPEG, or GIF",
        ),
      z.object({
        name: z.string(),
        path: z.string(),
        size: z.number(),
        isImage: z.boolean().optional(),
      }),
    ]),
  )
  .max(10, "You can only upload up to 10 files")

const validateFile = async (file: File): Promise<{ valid: boolean; error?: string }> => {
  if (file.size > 500 * 1024 * 1024) {
    return { valid: false, error: "File exceeds maximum size of 500MB" }
  }

  const fileName = file.name.toLowerCase()
  const validExtensions = [".pdf", ".txt", ".docx", ".png", ".jpg", ".jpeg", ".gif"]
  const hasValidExtension = validExtensions.some((ext) => fileName.endsWith(ext))

  if (!hasValidExtension) {
    return {
      valid: false,
      error: "Invalid file type. Supported types: PDF, TXT, DOCX, PNG, JPG, JPEG, GIF",
    }
  }

  if (isImageFile(fileName)) {
    try {
      const validImageTypes = ["image/png", "image/jpeg", "image/jpg", "image/gif"]
      if (!validImageTypes.includes(file.type)) {
        return {
          valid: false,
          error: "Invalid image type. File extension doesn't match content type.",
        }
      }
    } catch (error) {
      logger.error("Error validating image file", {
        context: "validateFile",
        fileName,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      })
      return { valid: false, error: "Failed to validate image file" }
    }
  }

  return { valid: true }
}

const sanitizeFileName = (fileName: string): string => {
  const parts = fileName.split(".")
  const extension = parts.length > 1 ? "." + parts.pop() : ""
  let baseName = parts.join(".")

  baseName = baseName
    .replace(/[^\w\s.-]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/__+/g, "_")
    .substring(0, 100)

  const timestamp = Date.now()
  const randomString = Math.random().toString(36).substring(2, 8)

  return `${baseName}_${timestamp}_${randomString}${extension}`
}

const triggerFileParsing = async (path: string) => {
  try {
    fetch(
      `${process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || ""}/api/tasks/parse-file`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.INTERNAL_API_KEY || "",
        },
        body: JSON.stringify({ path }),
      },
    ).catch((err) => {
      logger.error("Failed to queue parsing for file", {
        context: "triggerFileParsing",
        path,
        error: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString(),
      })
    })
    logger.info("Triggered parsing for file", { path, timestamp: new Date().toISOString() })
  } catch (error) {
    logger.error("Error triggering parsing for file", {
      context: "triggerFileParsing",
      path,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
  }
}

const deleteFileFromSupabase = async (
  files: z.infer<typeof fileSchema>,
  user: UserInfo<{ withOnboarding: true }>,
) => {
  const filesToDelete: BusinessFile[] = []

  // Get the first onboarding record since onboarding is an array
  const onboarding = user.onboarding?.[0]

  if (onboarding && Array.isArray(onboarding.referenceFiles)) {
    for (const file of onboarding.referenceFiles) {
      if (
        !files.some((f) => {
          if (f instanceof File) {
            return true
          } else {
            return f.path === file.path
          }
        })
      ) {
        filesToDelete.push(file)
      }
    }
  } else {
    logger.info(
      `[${new Date().toISOString()}] [User: ${user.id}] No inspiration files found or business is undefined`,
    )
    return { error: null, data: files }
  }

  if (filesToDelete.length > 0) {
    const supabase = await createClient()
    try {
      const startTime = Date.now()
      await supabase.storage.from("onboarding-context").remove(filesToDelete.map((f) => f.path))
      const duration = Date.now() - startTime
      logger.info(
        `[${new Date().toISOString()}] [User: ${user.id}] Files deleted from supabase: ${filesToDelete.map((f) => f.path).join(", ")} (${duration}ms)`,
      )
      return {
        error: null,
        data: files.filter(
          (f) =>
            !filesToDelete.some((ftd) => {
              if (f instanceof File) {
                return true
              } else {
                return f.path === ftd.path
              }
            }),
        ),
      }
    } catch (error) {
      logger.error(
        `[${new Date().toISOString()}] [User: ${user.id}] Error deleting files from supabase:`,
        error,
      )
      Sentry.captureException(error, {
        tags: {
          user_id: user.id,
          files: filesToDelete.map((f) => f.path).join(", "),
        },
      })
      return { error: "Failed to delete files from supabase", data: files }
    }
  } else {
    logger.info(`[${new Date().toISOString()}] [User: ${user.id}] No files to delete`)
    return { error: null, data: files }
  }
}

const uploadFiles = async (
  files: File[],
  user: UserInfo<{ withOnboarding: true }>,
): Promise<{
  files: UploadedFile[] | null
  error: string | null
  duplicates?: string[]
}> => {
  const supabase = await createClient()
  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  logger.info(
    `[${new Date().toISOString()}] [User: ${user.id}] Uploading ${files.length} files (${totalSize} bytes)`,
  )

  // Get the onboarding record for the specific agent
  // Note: This function needs to be updated to accept agentId parameter
  const onboarding = user.onboarding?.[0] // TODO: Fix this to use agent-specific lookup

  if (!onboarding || !onboarding.id) {
    logger.error(
      `[${new Date().toISOString()}] [User: ${user.id}] Business or business ID is undefined`,
    )
    return { files: null, error: "Business not found" }
  }

  const validationPromises = files.map(async (file) => {
    const result = await validateFile(file)
    return {
      file,
      ...result,
    }
  })

  const validationResults = await Promise.all(validationPromises)
  const invalidFiles = validationResults.filter((r) => !r.valid)

  if (invalidFiles.length > 0) {
    const errors = invalidFiles.map((r) => `${r.file.name}: ${r.error}`).join(", ")
    logger.error(`[${new Date().toISOString()}] [User: ${user.id}] Invalid files: ${errors}`)
    return { files: null, error: `Invalid files: ${errors}` }
  }

  const duplicateFileNames: string[] = []
  const nonDuplicateFiles: File[] = []

  const { data: existingFiles } = await supabase.storage
    .from("onboarding-context")
    .list(onboarding.id)

  const existingFilesMap = new Map()
  if (existingFiles) {
    existingFiles.forEach((file) => {
      existingFilesMap.set(file.name.toLowerCase(), {
        size: file.metadata?.size,
        path: `${onboarding.id}/${file.name}`,
      })
    })
  }

  for (const file of files) {
    const sanitizedName = sanitizeFileName(file.name)

    const existingFile = Array.from(existingFilesMap.keys()).find((name) =>
      name.startsWith(sanitizedName.split("_")[0].toLowerCase()),
    )

    if (existingFile) {
      duplicateFileNames.push(file.name)
    } else {
      nonDuplicateFiles.push(file)
    }
  }

  if (nonDuplicateFiles.length === 0) {
    logger.info(
      `[${new Date().toISOString()}] [User: ${user.id}] All files are duplicates: ${duplicateFileNames.join(", ")}`,
    )
    return {
      files: [],
      error: null,
      duplicates: duplicateFileNames,
    }
  }

  const fileUploadPromises = nonDuplicateFiles.map(async (file) => {
    const startTime = Date.now()
    try {
      const originalName = file.name
      const sanitizedName = sanitizeFileName(file.name)
      const fileIsImage = isImageFile(file.name)

      logger.info(
        `[${new Date().toISOString()}] [User: ${user.id}] Sanitized filename: "${originalName}" → "${sanitizedName}" (${fileIsImage ? "image" : "document"})`,
      )

      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .upload(`${onboarding.id}/${sanitizedName}`, file, {
          cacheControl: "3600",
          upsert: false,
        })
      const duration = Date.now() - startTime

      if (error) {
        logger.error(
          `[${new Date().toISOString()}] [User: ${user.id}] Error uploading file ${originalName} (${duration}ms):`,
          error,
        )
        return {
          success: false,
          data: null,
          error,
          size: file.size,
          name: originalName,
        }
      } else {
        logger.info(
          `[${new Date().toISOString()}] [User: ${user.id}] File uploaded: ${originalName} (${file.size} bytes) in ${duration}ms`,
        )

        const path = data?.path || `${onboarding.id}/${sanitizedName}`

        const extension = originalName.toLowerCase().split(".").pop() || ""
        if (["pdf", "txt", "docx"].includes(extension)) {
          triggerFileParsing(path)
        }

        return {
          success: true,
          data,
          error: null,
          size: file.size,
          name: originalName,
          path,
          isImage: fileIsImage,
        }
      }
    } catch (error) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [User: ${user.id}] Exception uploading file ${file.name} (${duration}ms):`,
        error,
      )
      return {
        success: false,
        data: null,
        error,
        size: file.size,
        name: file.name,
      }
    }
  })

  const results = await Promise.all(fileUploadPromises)
  if (results.some((r) => !r.success)) {
    const failedFiles = results
      .filter((r) => !r.success)
      .map((r) => r.name)
      .join(", ")
    logger.error(
      `[${new Date().toISOString()}] [User: ${user.id}] Failed to upload files: ${failedFiles}`,
    )
    return {
      files: null,
      error: "Failed to upload files",
      duplicates: duplicateFileNames,
    }
  }

  const uploadedFiles = results
    .filter((r) => r.success && r.path)
    .map((r) => {
      return {
        name: r.name,
        path: r.path!,
        size: r.size,
        isImage: r.isImage,
      }
    })

  return { files: uploadedFiles, error: null, duplicates: duplicateFileNames }
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID()
  const startTime = Date.now()
  logger.info(`[${new Date().toISOString()}] [RequestID: ${requestId}] POST /api/files started`)

  try {
    const { data: user, error: authError } = await getUserInfo({ withOnboarding: true })
    if (authError || !user) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] Unauthorized: ${authError || "No user found"} (${duration}ms)`,
      )
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    logger.info(
      `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] User authenticated`,
    )

    // Get the onboarding record for the specific agent
    // Note: This function needs to be updated to accept agentId parameter
    const onboarding = user.onboarding?.[0] // TODO: Fix this to use agent-specific lookup

    if (!onboarding || !onboarding.id) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Business not found (${duration}ms)`,
      )
      return NextResponse.json(
        { error: "Business not found. Please complete business setup first." },
        { status: 400 },
      )
    }

    let formData
    try {
      formData = await request.formData()
    } catch (error) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error parsing form data (${duration}ms):`,
        error,
      )
      return NextResponse.json({ error: "Invalid form data" }, { status: 400 })
    }

    const files = formData.getAll("files") as (File | string)[]
    logger.info(
      `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Received ${files.length} files`,
    )

    let jsonFiles
    try {
      jsonFiles = files.map((file) => {
        if (typeof file === "string") {
          return JSON.parse(file) as BusinessFile
        } else {
          return file
        }
      })
    } catch (error) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error parsing file JSON (${duration}ms):`,
        error,
      )
      return NextResponse.json({ error: "Invalid file format" }, { status: 400 })
    }

    const parsedFiles = fileSchema.safeParse(jsonFiles)
    if (!parsedFiles.success) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Invalid files (${duration}ms):`,
        parsedFiles.error,
      )
      return NextResponse.json(
        { error: "Invalid files", details: parsedFiles.error.flatten() },
        { status: 400 },
      )
    }

    const deleteStartTime = Date.now()
    const { error, data: filesToKeep } = await deleteFileFromSupabase(parsedFiles.data || [], user)
    const deleteEndTime = Date.now()

    if (error) {
      const duration = Date.now() - startTime
      logger.error(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error deleting files (${duration}ms): ${error}`,
      )
      return NextResponse.json({ error }, { status: 500 })
    }

    logger.info(
      `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Files deletion completed in ${deleteEndTime - deleteStartTime}ms`,
    )

    const filesToUpload: File[] = []
    const existingFiles: UploadedFile[] = []

    for (const file of filesToKeep || []) {
      if (file instanceof File) {
        filesToUpload.push(file)
      } else if (file.path) {
        existingFiles.push({
          name: file.name,
          path: file.path,
          size: file.size,
        })
      }
    }

    let allUploadedFiles: UploadedFile[] = [...existingFiles]

    if (filesToUpload.length > 0) {
      const uploadStartTime = Date.now()
      return uploadFiles(filesToUpload, user).then((uploadResult) => {
        const { error: uploadError, files: newlyUploadedFiles, duplicates } = uploadResult
        const uploadEndTime = Date.now()

        if (uploadError || !newlyUploadedFiles) {
          const duration = Date.now() - startTime
          logger.error(
            `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error uploading files (${duration}ms): ${uploadError}`,
          )

          return NextResponse.json(
            {
              files: [] as UploadedFile[],
              duplicates: [] as string[],
              error: uploadError,
            },
            { status: uploadError === "Business not found" ? 400 : 500 },
          )
        }

        allUploadedFiles = [...allUploadedFiles, ...newlyUploadedFiles]

        const duration = Date.now() - startTime
        logger.info(
          `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Upload completed in ${uploadEndTime - uploadStartTime}ms. Total request time: ${duration}ms`,
        )

        return NextResponse.json(
          {
            files: allUploadedFiles,
            duplicates: (duplicates || []) as string[],
            error: null,
          },
          { status: 200 },
        )
      })
    } else {
      const duration = Date.now() - startTime
      logger.info(
        `[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] No files to upload. Total request time: ${duration}ms`,
      )

      return NextResponse.json(
        {
          files: allUploadedFiles,
          duplicates: [] as string[],
          error: null,
        },
        { status: 200 },
      )
    }
  } catch (error) {
    const duration = Date.now() - startTime
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

    logger.error("Error processing file upload", {
      endpoint: "/api/files",
      method: "POST",
      requestId,
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      duration,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json(
      {
        files: [] as UploadedFile[],
        error: "Failed to upload files",
      },
      { status: 500 },
    )
  }
}
