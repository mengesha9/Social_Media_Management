"use server"

import { createClient } from "@/lib/supabase/server"
import { documentUploadsTable, db, eq } from "@squib/db"
import pdfParse from "pdf-parse/lib/pdf-parse.js"
import officeparser from "officeparser"

export async function parseDocumentServer(documentId: string) {
  try {

    // Get document from database
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      return { success: false, error: "Document not found" }
    }


    // Skip if already parsed
    if (document.isParsed && document.parsedPath) {
      return { success: true, message: "Document already parsed", parsedPath: document.parsedPath }
    }

    const supabase = await createClient()
    
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("agent-create-files")
      .download(document.path)
      
    if (downloadError || !fileData) {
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
    
    return { 
      success: true, 
      parsedPath,
      size: parsedContent.length,
      duration
    }
  } catch (error: Error | unknown) {
    return { 
      success: false, 
      error: "Failed to process document",
      details: error instanceof Error ? error.message : "Unknown error"
    }
  }
}