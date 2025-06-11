import { createClient } from "@/lib/supabase/server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { businessesTable } from "@squib/db"
import { parsedDocumentsTable } from "@squib/db/src/schema/tracking/parsed-documents-schema"
import { eq, and } from "drizzle-orm"
import { db } from "@squib/db"
import pdf from "pdf-parse"
import officeParser from "officeparser"

// Define PDFInfo interface for better type safety
interface PDFInfo {
  Author?: string
  CreationDate?: string
  ModDate?: string
  Title?: string
  [key: string]: any
}

// Define parsed document metadata interface
interface ParsedDocumentMetadata {
  pageCount?: number
  wordCount?: number
  createdDate?: string
  modifiedDate?: string
  author?: string
  title?: string
  [key: string]: any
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
      .where(and(eq(businessesTable.id, businessId), eq(businessesTable.userId, user.id)))
      .limit(1)

    if (!business.length) {
      return { data: null, error: "Business not found or unauthorized" }
    }

    const businessData = business[0]
    const supabase = await createClient()
    
    // Get all supported files from inspiration files
    const supportedFiles = businessData.inspirationFiles.filter(file => {
      const ext = file.name.toLowerCase().split('.').pop()
      return ['pdf', 'txt', 'docx'].includes(ext || '')
    })

    if (!supportedFiles.length) {
      return { data: null, error: "No supported files found to parse" }
    }

    const parsedDocuments = []

    for (const file of supportedFiles) {
      try {
        // Check if already parsed
        const existingParsed = await db
          .select()
          .from(parsedDocumentsTable)
          .where(
            and(
              eq(parsedDocumentsTable.businessId, businessId),
              eq(parsedDocumentsTable.sourceFilePath, file.path)
            )
          )
          .limit(1)

        if (existingParsed.length && existingParsed[0].parseStatus === 'completed') {
          parsedDocuments.push(existingParsed[0])
          continue
        }

        // Download file from Supabase storage
        const { data: fileData, error: downloadError } = await supabase.storage
          .from("onboarding-context")
          .download(file.path)

        if (downloadError || !fileData) {
          console.error(`Failed to download file ${file.path}:`, downloadError)
          
          // Update or create failed parsing record
          const failedDoc = {
            businessId,
            sourceFilePath: file.path,
            sourceFileName: file.name,
            content: '',
            parseStatus: 'failed' as const,
            parseError: downloadError?.message || 'Failed to download file',
            updatedAt: new Date(),
          }

          if (existingParsed.length) {
            await db
              .update(parsedDocumentsTable)
              .set(failedDoc)
              .where(eq(parsedDocumentsTable.id, existingParsed[0].id))
          } else {
            await db.insert(parsedDocumentsTable).values(failedDoc)
          }
          
          continue
        }

        // Convert blob to buffer
        const buffer = Buffer.from(await fileData.arrayBuffer())

        let parsedText = ''
        let metadata: ParsedDocumentMetadata = {}
        const extension = file.name.toLowerCase().split('.').pop()

        // Parse based on file type
        if (extension === 'pdf') {
          // Use pdf-parse for PDFs as it provides better metadata
          const pdfData = await pdf(buffer)
          parsedText = pdfData.text
          
          // Type assertion for PDF info with null check
          const pdfInfo = pdfData.info as PDFInfo | null
          
          metadata = {
            pageCount: pdfData.numpages,
            wordCount: pdfData.text.split(/\s+/).filter(word => word.length > 0).length,
            createdDate: pdfInfo?.CreationDate,
            modifiedDate: pdfInfo?.ModDate,
            author: pdfInfo?.Author,
            title: pdfInfo?.Title,
          }
        } else if (extension === 'txt') {
          // For TXT files, just convert buffer to string
          parsedText = buffer.toString('utf-8')
          metadata = {
            wordCount: parsedText.split(/\s+/).filter(word => word.length > 0).length,
          }
        } else if (extension === 'docx') {
          // Use officeparser for DOCX files
          parsedText = await officeParser.parseOfficeAsync(buffer)
          metadata = {
            wordCount: parsedText.split(/\s+/).filter(word => word.length > 0).length,
          }
        }

        // Create summary (first 500 characters)
        const summary = parsedText.substring(0, 500).trim() + 
          (parsedText.length > 500 ? '...' : '')

        // Save parsed content
        const parsedDoc = {
          businessId,
          sourceFilePath: file.path,
          sourceFileName: file.name,
          content: parsedText,
          summary,
          metadata,
          parseStatus: 'completed' as const,
          parseError: null,
          parsedAt: new Date(),
          updatedAt: new Date(),
        }

        let savedDoc
        if (existingParsed.length) {
          const [updated] = await db
            .update(parsedDocumentsTable)
            .set(parsedDoc)
            .where(eq(parsedDocumentsTable.id, existingParsed[0].id))
            .returning()
          savedDoc = updated
        } else {
          const [inserted] = await db
            .insert(parsedDocumentsTable)
            .values(parsedDoc)
            .returning()
          savedDoc = inserted
        }

        parsedDocuments.push(savedDoc)

      } catch (parseError) {
        console.error(`Failed to parse file ${file.path}:`, parseError)
        
        // Save failed parsing record
        const failedDoc = {
          businessId,
          sourceFilePath: file.path,
          sourceFileName: file.name,
          content: '',
          parseStatus: 'failed' as const,
          parseError: parseError instanceof Error ? parseError.message : 'Unknown parsing error',
          updatedAt: new Date(),
        }

        const existingParsed = await db
          .select()
          .from(parsedDocumentsTable)
          .where(
            and(
              eq(parsedDocumentsTable.businessId, businessId),
              eq(parsedDocumentsTable.sourceFilePath, file.path)
            )
          )
          .limit(1)

        if (existingParsed.length) {
          await db
            .update(parsedDocumentsTable)
            .set(failedDoc)
            .where(eq(parsedDocumentsTable.id, existingParsed[0].id))
        } else {
          await db.insert(parsedDocumentsTable).values(failedDoc)
        }
      }
    }

    return { 
      data: parsedDocuments, 
      error: null 
    }

  } catch (error) {
    console.error("Error parsing documents:", error)
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Failed to parse documents" 
    }
  }
} 