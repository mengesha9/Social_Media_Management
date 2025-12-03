import { createClient } from "@/lib/supabase/server"
import { db, documentUploadsTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"
import officeparser from "officeparser"
import pdfParse from "pdf-parse/lib/pdf-parse.js"

export const runtime = "nodejs"
export const maxDuration = 300 // 5 minutes for large files

export async function POST(req: NextRequest) {
  try {
    logger.info("Document parsing request received", {
      endpoint: "/api/tasks/parse-document",
      method: "POST",
    })

    const { documentId } = await req.json()
    logger.info("Document ID received", { endpoint: "/api/tasks/parse-document", documentId })

    if (!documentId) {
      logger.error("Missing document ID", { endpoint: "/api/tasks/parse-document", method: "POST" })
      return NextResponse.json({ error: "Missing document ID" }, { status: 400 })
    }

    // Get document from database
    logger.info("Fetching document from database", {
      endpoint: "/api/tasks/parse-document",
      documentId,
    })
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      logger.error("Document not found", { endpoint: "/api/tasks/parse-document", documentId })
      return NextResponse.json({ error: "Document not found" }, { status: 404 })
    }

    logger.info("Found document", {
      endpoint: "/api/tasks/parse-document",
      documentName: document.name,
      isParsed: document.isParsed,
    })

    // Skip if already parsed
    if (document.isParsed && document.parsedPath) {
      logger.info("Document already parsed", {
        endpoint: "/api/tasks/parse-document",
        parsedPath: document.parsedPath,
      })
      return NextResponse.json({
        success: true,
        message: "Document already parsed",
        parsedPath: document.parsedPath,
      })
    }

    const supabase = await createClient()

    const { data: fileData, error: downloadError } = await supabase.storage
      .from("agent-create-files")
      .download(document.path)

    if (downloadError || !fileData) {
      logger.error("File not found in storage", {
        endpoint: "/api/tasks/parse-document",
        path: document.path,
      })
      await db
        .update(documentUploadsTable)
        .set({
          parseError: `File not found: ${downloadError?.message}`,
          updated_at: new Date(),
        })
        .where(eq(documentUploadsTable.id, documentId))
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    const fileExtension = document.path.toLowerCase().split(".").pop() || ""
    let parsedContent = ""

    logger.info("Processing document", {
      endpoint: "/api/tasks/parse-document",
      path: document.path,
      size: fileData.size,
    })
    const startTime = Date.now()

    try {
      if (fileExtension === "pdf") {
        const arrayBuffer = await fileData.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const data = await pdfParse(buffer)
        parsedContent = data.text || ""
      } else if (fileExtension === "docx") {
        const arrayBuffer = await fileData.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        parsedContent = await officeparser.parseOfficeAsync(buffer)
      } else if (fileExtension === "txt") {
        parsedContent = await fileData.text()
      } else {
        parsedContent = await fileData.text()
      }
    } catch (parseError: Error | unknown) {
      logger.error("Error parsing document", {
        endpoint: "/api/tasks/parse-document",
        path: document.path,
        error: parseError,
      })
      const errorMessage = `ERROR: Could not parse document. ${parseError instanceof Error ? parseError.message : "Unknown error"}`

      // Update document with parse error
      await db
        .update(documentUploadsTable)
        .set({
          parseError: errorMessage,
          updated_at: new Date(),
        })
        .where(eq(documentUploadsTable.id, documentId))

      return NextResponse.json({ error: errorMessage }, { status: 500 })
    }

    // Create parsed file path
    const pathParts = document.path.split("/")
    const originalFilename = pathParts[pathParts.length - 1]
    const filenameWithoutExt =
      originalFilename.substring(0, originalFilename.lastIndexOf(".")) || originalFilename
    const parsedDirectory = document.path.substring(0, document.path.lastIndexOf("/"))
    const parsedFilename = `${filenameWithoutExt}_parsed.txt`
    const parsedPath = `${parsedDirectory}/${parsedFilename}`

    // Upload parsed content
    const parsedBlob = new Blob([parsedContent], { type: "text/plain" })
    const { error: uploadError } = await supabase.storage
      .from("agent-create-files")
      .upload(parsedPath, parsedBlob, {
        contentType: "text/plain",
        cacheControl: "3600",
      })

    if (uploadError) {
      logger.error("Error uploading parsed document", {
        endpoint: "/api/tasks/parse-document",
        parsedPath,
        error: uploadError,
      })
      await db
        .update(documentUploadsTable)
        .set({
          parseError: `Failed to upload parsed content: ${uploadError.message}`,
          updated_at: new Date(),
        })
        .where(eq(documentUploadsTable.id, documentId))
      return NextResponse.json({ error: "Failed to upload parsed document" }, { status: 500 })
    }

    // Update document record with parsed info
    await db
      .update(documentUploadsTable)
      .set({
        parsedPath,
        isParsed: true,
        parseError: null,
        updated_at: new Date(),
      })
      .where(eq(documentUploadsTable.id, documentId))

    const duration = Date.now() - startTime
    logger.info("Document processed successfully", {
      endpoint: "/api/tasks/parse-document",
      duration,
      sourcePath: document.path,
      parsedPath,
      contentLength: parsedContent.length,
    })

    return NextResponse.json({
      success: true,
      parsedPath,
      size: parsedContent.length,
      duration,
    })
  } catch (error: Error | unknown) {
    logger.error("Error in document processing", {
      endpoint: "/api/tasks/parse-document",
      method: "POST",
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json(
      {
        error: "Failed to process document",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
