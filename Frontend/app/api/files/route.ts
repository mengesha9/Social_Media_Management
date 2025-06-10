import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { UserInfo } from "@/types/user"
import { type BusinessFile } from "@squib/db"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import pdfParse from "pdf-parse/lib/pdf-parse.js"
import officeparser from "officeparser"

// Define a simpler type for our internal usage
interface UploadedFile {
  name: string
  path: string
  size: number
}

const fileSchema = z
  .array(
    z.union([
      z
        .instanceof(File)
        .refine(
          (file) => file.size <= 500 * 1024 * 1024,
          "File must be 500MB or less"
        )
        .refine(
          (file) =>
            [".pdf", ".txt", ".docx"].some((ext) =>
              file.name.toLowerCase().endsWith(ext)
            ),
          "File must be PDF, TXT, or DOCX"
        ),
      z.object({
        name: z.string(),
        path: z.string(),
        size: z.number(),
      }),
    ])
  )
  .max(10, "You can only upload up to 10 files")

const sanitizeFileName = (fileName: string): string => {
  // Replace spaces and special characters with underscores
  const sanitized = fileName
    .replace(/[^\w\s.-]/g, "_")  // Replace any character that's not alphanumeric, underscore, space, dot, or dash
    .replace(/\s+/g, "_")        // Replace spaces with underscores
    .replace(/__+/g, "_")        // Replace multiple underscores with a single one
    .substring(0, 100);          // Limit filename length

  return sanitized;
}

// Parse file content based on type
const parseFileContent = async (fileData: Blob, fileName: string): Promise<string> => {
  const fileExtension = fileName.toLowerCase().split('.').pop();
  
  try {
    if (fileExtension === 'txt') {
      // Parse TXT
      return await fileData.text();
    } 
    else if (fileExtension === 'pdf') {
      // Parse PDF using pdf-parse
      const arrayBuffer = await fileData.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const data = await pdfParse(buffer);
      return data.text || '';
    } 
    else if (fileExtension === 'docx') {
      // Parse DOCX using officeparser
      const arrayBuffer = await fileData.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const content = await officeparser.parseOfficeAsync(buffer);
      return content || '';
    } 
    else {
      // Default text extraction for unsupported file types
      return await fileData.text();
    }
  } catch (error) {
    console.error(`Error parsing ${fileName}:`, error);
    throw new Error(`Failed to parse ${fileName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

const deleteFileFromSupabase = async (
  files: z.infer<typeof fileSchema>,
  user: UserInfo
) => {
  const filesToDelete: BusinessFile[] = []

  // and file that is stored on user... but isn't in files as a BusinessFile needs to be deleted
  for (const file of user.business.inspirationFiles) {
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

  if (filesToDelete.length > 0) {
    const supabase = await createClient()
    try {
      const startTime = Date.now()
      await supabase.storage
        .from("onboarding-context")
        .remove(filesToDelete.map((f) => f.path))
      const duration = Date.now() - startTime
      console.log(
        `[${new Date().toISOString()}] [User: ${user.id}] Files deleted from supabase: ${filesToDelete.map((f) => f.path).join(', ')} (${duration}ms)`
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
            })
        ),
      }
    } catch (error) {
      console.error(`[${new Date().toISOString()}] [User: ${user.id}] Error deleting files from supabase:`, error)
      return { error: "Failed to delete files from supabase", data: files }
    }
  } else {
    console.log(`[${new Date().toISOString()}] [User: ${user.id}] No files to delete`)
    return { error: null, data: files }
  }
}

const uploadFiles = async (files: File[], user: UserInfo): Promise<{files: UploadedFile[] | null, error: string | null}> => {
  const supabase = await createClient()
  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  console.log(`[${new Date().toISOString()}] [User: ${user.id}] Uploading ${files.length} files (${totalSize} bytes)`)
  
  const fileUploadPromises = files.map(async (file) => {
    const startTime = Date.now()
    try {
      // Sanitize the file name to ensure it's storage-compatible
      const originalName = file.name;
      const sanitizedName = sanitizeFileName(file.name);
      
      console.log(`[${new Date().toISOString()}] [User: ${user.id}] Sanitized filename: "${originalName}" → "${sanitizedName}"`);
      
      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .upload(`${user.business.id}/${sanitizedName}`, file)
      const duration = Date.now() - startTime
      
      if (error) {
        console.error(`[${new Date().toISOString()}] [User: ${user.id}] Error uploading file ${originalName} (${duration}ms):`, error)
        return { success: false, data: null, error, size: file.size, name: originalName }
      } else {
        console.log(`[${new Date().toISOString()}] [User: ${user.id}] File uploaded: ${originalName} (${file.size} bytes) in ${duration}ms`)
        // Make sure path is never undefined
        const path = data?.path || `${user.business.id}/${sanitizedName}`;
        return { 
          success: true,
          data, 
          error: null, 
          size: file.size, 
          name: originalName,
          path
        }
      }
    } catch (error) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [User: ${user.id}] Exception uploading file ${file.name} (${duration}ms):`, error)
      return { success: false, data: null, error, size: file.size, name: file.name }
    }
  })
  
  const results = await Promise.all(fileUploadPromises)
  if (results.some((r) => !r.success)) {
    const failedFiles = results.filter(r => !r.success).map(r => r.name).join(', ')
    console.error(`[${new Date().toISOString()}] [User: ${user.id}] Failed to upload files: ${failedFiles}`)
    return { files: null, error: "Failed to upload files" }
  }
  
  // At this point, all uploads were successful, so we can safely cast
  const uploadedFiles = results
    .filter(r => r.success && r.path)
    .map((r) => {
      return {
        name: r.name,
        path: r.path!,
        size: r.size,
      }
    })
  
  return { files: uploadedFiles, error: null }
}

// Queue uploaded files for parsing and save to parsed_documents table
const queueFilesForParsing = async (uploadedFiles: UploadedFile[], user: UserInfo) => {
  if (!uploadedFiles.length) {
    return { success: true, count: 0 }
  }

  const supabase = await createClient()
  const startTime = Date.now()
  
  try {
    // Create entries in parsed_documents table for each file
    const insertPromises = uploadedFiles.map(async (file) => {
      try {
        const { error } = await supabase
          .from('parsed_documents')
          .insert({
            business_id: user.business.id,
            source_file_path: file.path,
            source_file_name: file.name,
            content: '', // Will be populated during parsing
            metadata: { 
              size: file.size,
              uploaded_at: new Date().toISOString()
            },
            parse_status: 'pending'
          })
        
        if (error) {
          console.error(`[${new Date().toISOString()}] [User: ${user.id}] Error queueing file for parsing: ${file.name}`, error)
          return { success: false, file }
        }
        
        console.log(`[${new Date().toISOString()}] [User: ${user.id}] File queued for parsing: ${file.name}`)
        return { success: true, file }
      } catch (error) {
        console.error(`[${new Date().toISOString()}] [User: ${user.id}] Exception queueing file for parsing: ${file.name}`, error)
        return { success: false, file }
      }
    })
    
    const results = await Promise.all(insertPromises)
    const duration = Date.now() - startTime
    const successCount = results.filter(r => r.success).length
    
    console.log(`[${new Date().toISOString()}] [User: ${user.id}] Queued ${successCount}/${uploadedFiles.length} files for parsing in ${duration}ms`)
    
    return { 
      success: successCount > 0, 
      count: successCount 
    }
  } catch (error) {
    console.error(`[${new Date().toISOString()}] [User: ${user.id}] Error queueing files for parsing:`, error)
    return { success: false, count: 0 }
  }
}

// Process all pending documents for a business
const processQueuedFiles = async (businessId: string, requestId: string, userId: string) => {
  try {
    const processingStartTime = Date.now()
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Starting automatic file processing`)
    
    // Fetch pending documents
    const supabase = await createClient()
    const { data: pendingDocuments, error: fetchError } = await supabase
      .from('parsed_documents')
      .select('*')
      .eq('business_id', businessId)
      .eq('parse_status', 'pending')
      .order('created_at', { ascending: false })
    
    if (fetchError || !pendingDocuments || pendingDocuments.length === 0) {
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] No pending documents found for processing`)
      return { processed: 0, total: 0 }
    }
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Found ${pendingDocuments.length} pending documents to process`)
    
    // Process each document
    const processPromises = pendingDocuments.map(async (document) => {
      try {
        console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Processing document: ${document.source_file_name}`)
        
        // Set status to processing
        await supabase
          .from('parsed_documents')
          .update({
            parse_status: 'processing',
            updated_at: new Date().toISOString()
          })
          .eq('id', document.id)
        
        // Download file
        const { data: fileData, error: downloadError } = await supabase.storage
          .from('onboarding-context')
          .download(document.source_file_path)
        
        if (downloadError || !fileData) {
          console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Error downloading file ${document.source_file_path}:`, downloadError)
          
          // Update document with error
          await supabase
            .from('parsed_documents')
            .update({
              parse_status: 'error',
              parse_error: downloadError?.message || 'Failed to download file',
              updated_at: new Date().toISOString()
            })
            .eq('id', document.id)
          
          return { id: document.id, success: false }
        }
        
        // Parse file content
        try {
          console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Parsing content from ${document.source_file_name}`)
          const parseStartTime = Date.now()
          
          // Extract content using the appropriate parser
          const content = await parseFileContent(fileData, document.source_file_name)
          
          const parseDuration = Date.now() - parseStartTime
          console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Content parsed in ${parseDuration}ms, got ${content.length} characters`)
          
          // Generate a simple summary
          const summary = content.substring(0, 200) + (content.length > 200 ? '...' : '')
          
          // Update document with content
          await supabase
            .from('parsed_documents')
            .update({
              content,
              summary,
              parse_status: 'completed',
              parsed_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq('id', document.id)
          
          console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Successfully parsed document: ${document.source_file_name}`)
          
          return { id: document.id, success: true }
        } catch (parseError) {
          console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Error parsing file ${document.source_file_name}:`, parseError)
          
          // Update document with error
          await supabase
            .from('parsed_documents')
            .update({
              parse_status: 'error',
              parse_error: parseError instanceof Error ? parseError.message : 'Unknown parsing error',
              updated_at: new Date().toISOString()
            })
            .eq('id', document.id)
          
          return { id: document.id, success: false }
        }
      } catch (error) {
        console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Error processing document ${document.id}:`, error)
        
        // Update document with error
        await supabase
          .from('parsed_documents')
          .update({
            parse_status: 'error',
            parse_error: error instanceof Error ? error.message : 'Unknown processing error',
            updated_at: new Date().toISOString()
          })
          .eq('id', document.id)
        
        return { id: document.id, success: false }
      }
    })
    
    const results = await Promise.all(processPromises)
    const successCount = results.filter(r => r.success).length
    const duration = Date.now() - processingStartTime
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Processed ${successCount}/${pendingDocuments.length} documents in ${duration}ms`)
    
    return {
      processed: successCount,
      total: pendingDocuments.length
    }
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${userId}] Error during automatic processing:`, error)
    return { processed: 0, total: 0 }
  }
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID()
  const startTime = Date.now()
  console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] POST /api/files started`)
  
  try {
    // Get user info
    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] Unauthorized: ${authError || 'No user found'} (${duration}ms)`)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] User authenticated`)
    
    // Parse form data
    let formData
    try {
      formData = await request.formData()
    } catch (error) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error parsing form data (${duration}ms):`, error)
      return NextResponse.json({ error: "Invalid form data" }, { status: 400 })
    }
    
    const files = formData.getAll("files") as (File | string)[]
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Received ${files.length} files`)
    
    // Parse files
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
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error parsing file JSON (${duration}ms):`, error)
      return NextResponse.json({ error: "Invalid file format" }, { status: 400 })
    }

    const parsedFiles = fileSchema.safeParse(jsonFiles)
    if (!parsedFiles.success) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Invalid files (${duration}ms):`, parsedFiles.error)
      return NextResponse.json(
        { error: "Invalid files", details: parsedFiles.error.flatten() },
        { status: 400 }
      )
    }

    // Delete files
    const deleteStartTime = Date.now()
    const { error, data: filesToKeep } = await deleteFileFromSupabase(
      parsedFiles.data || [],
      user
    )
    const deleteEndTime = Date.now()

    if (error) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error deleting files (${duration}ms): ${error}`)
      return NextResponse.json({ error }, { status: 500 })
    }
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Files deletion completed in ${deleteEndTime - deleteStartTime}ms`)

    // Upload new files
    const filesToUpload: File[] = []
    const existingFiles: UploadedFile[] = []
    
    // Process existing files and ensure they match our UploadedFile interface
    for (const file of filesToKeep || []) {
      if (file instanceof File) {
        filesToUpload.push(file)
      } else if (file.path) {
        existingFiles.push({
          name: file.name,
          path: file.path,
          size: file.size
        })
      }
    }

    let allUploadedFiles: UploadedFile[] = [...existingFiles]
    let processingResult = { processed: 0, total: 0 }
    
    if (filesToUpload.length > 0) {
      const uploadStartTime = Date.now()
      const { error: uploadError, files: newlyUploadedFiles } = await uploadFiles(
        filesToUpload,
        user
      )
      const uploadEndTime = Date.now()
      
      if (uploadError || !newlyUploadedFiles) {
        const duration = Date.now() - startTime
        console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error uploading files (${duration}ms): ${uploadError}`)
        return NextResponse.json({ error: uploadError }, { status: 500 })
      }
      
      // Add newly uploaded files to the list
      allUploadedFiles = [...allUploadedFiles, ...newlyUploadedFiles]
      
      // Queue newly uploaded files for parsing
      const queueStartTime = Date.now()
      const { success, count } = await queueFilesForParsing(newlyUploadedFiles, user)
      const queueEndTime = Date.now()
      
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Queued ${count}/${newlyUploadedFiles.length} files for parsing in ${queueEndTime - queueStartTime}ms`)
      
      // Automatically process the queued files
      if (success && count > 0) {
        processingResult = await processQueuedFiles(user.business.id, requestId, user.id)
      }
      
      const duration = Date.now() - startTime
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Upload completed in ${uploadEndTime - uploadStartTime}ms. Total request time: ${duration}ms`)
    } else {
      const duration = Date.now() - startTime
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] No files to upload. Total request time: ${duration}ms`)
    }
    
    return NextResponse.json({ 
      files: allUploadedFiles,
      processing: processingResult
    }, { status: 200 })
    
  } catch (error) {
    const duration = Date.now() - startTime
    console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] Error processing file upload (${duration}ms):`, error)
    return NextResponse.json(
      { error: "Failed to upload files" },
      { status: 500 }
    )
  }
}
