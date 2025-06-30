import { createClient } from "@/lib/supabase/server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { businessesTable } from "@squib/db"
import { db, eq, and } from "@squib/db"

interface ParsedFile {
  originalPath: string
  originalName: string
  parsedPath: string
  parsedText: string
  success: boolean
  error?: string
}

export async function parseDocuments(businessId: string) {
  try {
    // Verify user authentication and ownership
    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    // Verify business ownership
    const business = await db
      .select()
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, businessId),
          eq(businessesTable.userId, user.id)
        )
      )
      .limit(1)

    if (!business.length) {
      return { data: null, error: "Business not found or unauthorized" }
    }

    const businessData = business[0]
    const supabase = await createClient()

    // Get all supported files from inspiration files
    const supportedFiles = businessData.inspirationFiles.filter((file) => {
      const ext = file.name.toLowerCase().split(".").pop()
      return ["pdf", "txt", "docx"].includes(ext || "")
    })

    if (!supportedFiles.length) {
      return { data: null, error: "No supported files found to parse" }
    }

    const parsedFiles: ParsedFile[] = []

    for (const file of supportedFiles) {
      try {
        // Get original filename info
        const pathParts = file.path.split("/")
        const originalFilename = pathParts[pathParts.length - 1]
        const filenameWithoutExt =
          originalFilename.substring(0, originalFilename.lastIndexOf(".")) ||
          originalFilename

        // Calculate path for parsed file
        const parsedDirectory = file.path.substring(
          0,
          file.path.lastIndexOf("/")
        )
        const parsedFilename = `${filenameWithoutExt}_parsed.txt`
        const parsedPath = `${parsedDirectory}/${parsedFilename}`

        // Check if parsed file already exists
        const { data: parsedFileData, error: parsedFileError } =
          await supabase.storage.from("onboarding-context").download(parsedPath)

        if (!parsedFileError && parsedFileData) {
          // Parsed file exists, read its content
          const parsedText = await parsedFileData.text()

          parsedFiles.push({
            originalPath: file.path,
            originalName: file.name,
            parsedPath,
            parsedText,
            success: true,
          })
          continue
        }

        // If parsed file doesn't exist, trigger parsing
        const parseResponse = await fetch("/api/tasks/parse-file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: file.path }),
        })

        if (!parseResponse.ok) {
          const errorText = await parseResponse.text()
          parsedFiles.push({
            originalPath: file.path,
            originalName: file.name,
            parsedPath,
            parsedText: "",
            success: false,
            error: `Failed to parse: ${errorText}`,
          })
          continue
        }

        // Wait a moment for file to be created
        await new Promise((resolve) => setTimeout(resolve, 500))

        // Try to load the freshly parsed file
        const { data: newParsedFile, error: newParsedError } =
          await supabase.storage.from("onboarding-context").download(parsedPath)

        if (newParsedError || !newParsedFile) {
          parsedFiles.push({
            originalPath: file.path,
            originalName: file.name,
            parsedPath,
            parsedText: "",
            success: false,
            error:
              newParsedError?.message || "Failed to retrieve parsed content",
          })
          continue
        }

        const parsedText = await newParsedFile.text()

        parsedFiles.push({
          originalPath: file.path,
          originalName: file.name,
          parsedPath,
          parsedText,
          success: true,
        })
      } catch (error) {
        parsedFiles.push({
          originalPath: file.path,
          originalName: file.name,
          parsedPath: "",
          parsedText: "",
          success: false,
          error:
            error instanceof Error
              ? error.message
              : "Unknown error parsing file",
        })
      }
    }

    return {
      data: parsedFiles,
      error: null,
    }
  } catch (error) {
    console.error("Error parsing documents:", error)
    return {
      data: null,
      error:
        error instanceof Error ? error.message : "Failed to parse documents",
    }
  }
}
