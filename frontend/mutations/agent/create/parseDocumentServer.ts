"use server"

import { createClient } from "@/lib/supabase/server"
import { documentUploadsTable, db, eq } from "@squib/db"
import pdfParse from "pdf-parse/lib/pdf-parse.js"
import officeparser from "officeparser"

export async function parseDocumentServer(documentId: string) {
  try {
    console.log(`[PARSE SERVER] Starting document parsing for: ${documentId}`)

    // Get document from database
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      console.error(`[PARSE SERVER] Document not found: ${documentId}`)
      return { success: false, error: "Document not found" }
    }

    console.log(`[PARSE SERVER] Found document: "${document.name}" (isParsed: ${document.isParsed})`)

    // Skip if already parsed
    if (document.isParsed && document.parsedPath) {
      console.log(`[PARSE SERVER] Document already parsed: ${document.parsedPath}`)
      return { success: true, message: "Document already parsed", parsedPath: document.parsedPath }
    }

    const supabase = await createClient()
    
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("agent-create-files")
      .download(document.path)
      
    if (downloadError || !fileData) {
      console.error(`[PARSE SERVER] File not found: ${document.path}`, downloadError)
      await db
        .update(documentUploadsTable)
        .set({ 
          parseError: `File not found: ${downloadError?.message}`,
          updated_at: new Date() 
        })
        .where(eq(documentUploadsTable.id, documentId))
      return { success: false, error: "File not found" }
    }
    
    const fileExtension = document.path.toLowerCase().split('.').pop() || ''
    let parsedContent = ""
    
    console.log(`[PARSE SERVER] Processing document: ${document.path} (${fileData.size} bytes)`)
    const startTime = Date.now()
    
    try {
      if (fileExtension === 'pdf') {
        const arrayBuffer = await fileData.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const data = await pdfParse(buffer)
        parsedContent = data.text || ''
      } 
      else if (fileExtension === 'docx') {
        const arrayBuffer = await fileData.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        parsedContent = await officeparser.parseOfficeAsync(buffer)
      }
      else if (fileExtension === 'txt') {
        parsedContent = await fileData.text()
      }
      else {
        parsedContent = await fileData.text()
      }
    } catch (parseError: Error | unknown) {
      console.error(`[PARSE SERVER] Error parsing document ${document.path}:`, parseError)
      const errorMessage = `ERROR: Could not parse document. ${parseError instanceof Error ? parseError.message : 'Unknown error'}`
      
      // Update document with parse error
      await db
        .update(documentUploadsTable)
        .set({ 
          parseError: errorMessage,
          updated_at: new Date() 
        })
        .where(eq(documentUploadsTable.id, documentId))
        
      return { success: false, error: errorMessage }
    }
    
    // Create parsed file path
    const pathParts = document.path.split('/')
    const originalFilename = pathParts[pathParts.length - 1]
    const filenameWithoutExt = originalFilename.substring(0, originalFilename.lastIndexOf('.')) || originalFilename
    const parsedDirectory = document.path.substring(0, document.path.lastIndexOf('/'))
    const parsedFilename = `${filenameWithoutExt}_parsed.txt`
    const parsedPath = `${parsedDirectory}/${parsedFilename}`
    
    // Upload parsed content
    const parsedBlob = new Blob([parsedContent], { type: 'text/plain' })
    const { error: uploadError } = await supabase.storage
      .from("agent-create-files")
      .upload(parsedPath, parsedBlob, {
        contentType: 'text/plain',
        cacheControl: '3600'
      })
      
    if (uploadError) {
      console.error(`[PARSE SERVER] Error uploading parsed document to ${parsedPath}:`, uploadError)
      await db
        .update(documentUploadsTable)
        .set({ 
          parseError: `Failed to upload parsed content: ${uploadError.message}`,
          updated_at: new Date() 
        })
        .where(eq(documentUploadsTable.id, documentId))
      return { success: false, error: "Failed to upload parsed document" }
    }
    
    // Update document record with parsed info
    await db
      .update(documentUploadsTable)
      .set({ 
        parsedPath,
        isParsed: true,
        parseError: null,
        updated_at: new Date() 
      })
      .where(eq(documentUploadsTable.id, documentId))
    
    const duration = Date.now() - startTime
    console.log(`[PARSE SERVER] Document processed in ${duration}ms: ${document.path} → ${parsedPath} (${parsedContent.length} chars)`)
    
    return { 
      success: true, 
      parsedPath,
      size: parsedContent.length,
      duration
    }
  } catch (error: Error | unknown) {
    console.error("[PARSE SERVER] Error in document processing:", error)
    return { 
      success: false, 
      error: "Failed to process document",
      details: error instanceof Error ? error.message : "Unknown error"
    }
  }
}