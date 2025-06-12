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
  isImage?: boolean
}

// Helper to determine if a file is an image
const isImageFile = (fileName: string): boolean => {
  const extension = fileName.toLowerCase().split('.').pop() || '';
  return ['png', 'jpg', 'jpeg', 'gif'].includes(extension);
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
            [".pdf", ".txt", ".docx", ".png", ".jpg", ".jpeg", ".gif"].some((ext) =>
              file.name.toLowerCase().endsWith(ext)
            ),
          "File must be PDF, TXT, DOCX, PNG, JPG, JPEG, or GIF"
        ),
      z.object({
        name: z.string(),
        path: z.string(),
        size: z.number(),
        isImage: z.boolean().optional(),
      }),
    ])
  )
  .max(10, "You can only upload up to 10 files")

// Additional security - validate image files properly
const validateFile = async (file: File): Promise<{ valid: boolean; error?: string }> => {
  // Check file size
  if (file.size > 500 * 1024 * 1024) {
    return { valid: false, error: "File exceeds maximum size of 500MB" };
  }

  // Check file extension
  const fileName = file.name.toLowerCase();
  const validExtensions = ['.pdf', '.txt', '.docx', '.png', '.jpg', '.jpeg', '.gif'];
  const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));
  
  if (!hasValidExtension) {
    return { valid: false, error: "Invalid file type. Supported types: PDF, TXT, DOCX, PNG, JPG, JPEG, GIF" };
  }

  // For images, perform additional validation
  if (isImageFile(fileName)) {
    try {
      // Basic MIME type validation for images
      const validImageTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
      if (!validImageTypes.includes(file.type)) {
        return { valid: false, error: "Invalid image type. File extension doesn't match content type." };
      }

      // Could add additional image validation here like checking magic bytes
      // but that would require more complex processing

    } catch (error) {
      console.error("Error validating image file:", error);
      return { valid: false, error: "Failed to validate image file" };
    }
  }

  return { valid: true };
};

// Enhance sanitization of filenames
const sanitizeFileName = (fileName: string): string => {
  // Get file extension
  const parts = fileName.split('.');
  const extension = parts.length > 1 ? '.' + parts.pop() : '';
  let baseName = parts.join('.');
  
  // Replace spaces and special characters with underscores
  baseName = baseName
    .replace(/[^\w\s.-]/g, "_")  // Replace any character that's not alphanumeric, underscore, space, dot, or dash
    .replace(/\s+/g, "_")        // Replace spaces with underscores
    .replace(/__+/g, "_")        // Replace multiple underscores with a single one
    .substring(0, 100);          // Limit filename length
  
  // Add a timestamp and random string to ensure uniqueness
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 8);
  
  return `${baseName}_${timestamp}_${randomString}${extension}`;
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

  // Check if business and inspirationFiles exist before accessing them
  if (user.business && Array.isArray(user.business.inspirationFiles)) {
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
  } else {
    console.log(`[${new Date().toISOString()}] [User: ${user.id}] No inspiration files found or business is undefined`)
    return { error: null, data: files }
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

const uploadFiles = async (files: File[], user: UserInfo): Promise<{files: UploadedFile[] | null, error: string | null, duplicates?: string[]}> => {
  const supabase = await createClient()
  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  console.log(`[${new Date().toISOString()}] [User: ${user.id}] Uploading ${files.length} files (${totalSize} bytes)`)
  
  // Check if business exists
  if (!user.business || !user.business.id) {
    console.error(`[${new Date().toISOString()}] [User: ${user.id}] Business or business ID is undefined`)
    return { files: null, error: "Business not found" }
  }
  
  // Validate all files first
  const validationPromises = files.map(async (file) => {
    const result = await validateFile(file);
    return {
      file,
      ...result
    };
  });
  
  const validationResults = await Promise.all(validationPromises);
  const invalidFiles = validationResults.filter(r => !r.valid);
  
  if (invalidFiles.length > 0) {
    const errors = invalidFiles.map(r => `${r.file.name}: ${r.error}`).join(', ');
    console.error(`[${new Date().toISOString()}] [User: ${user.id}] Invalid files: ${errors}`);
    return { files: null, error: `Invalid files: ${errors}` };
  }
  
  // Check for duplicate files by comparing name and size with existing files
  const duplicateFileNames: string[] = [];
  const nonDuplicateFiles: File[] = [];
  
  // Get list of existing files for this business
  const { data: existingFiles } = await supabase.storage
    .from("onboarding-context")
    .list(user.business.id);
  
  // Create a map of existing files by name
  const existingFilesMap = new Map();
  if (existingFiles) {
    existingFiles.forEach(file => {
      existingFilesMap.set(file.name.toLowerCase(), {
        size: file.metadata?.size,
        path: `${user.business.id}/${file.name}`
      });
    });
  }
  
  // Check each file for duplicates
  for (const file of files) {
    // Create sanitized name as it would be stored
    const sanitizedName = sanitizeFileName(file.name);
    
    // Check if this file already exists (by matching sanitized name pattern)
    const existingFile = Array.from(existingFilesMap.keys()).find(name => 
      name.startsWith(sanitizedName.split('_')[0].toLowerCase())
    );
    
    if (existingFile) {
      duplicateFileNames.push(file.name);
    } else {
      nonDuplicateFiles.push(file);
    }
  }
  
  // If all files are duplicates, return early
  if (nonDuplicateFiles.length === 0) {
    console.log(`[${new Date().toISOString()}] [User: ${user.id}] All files are duplicates: ${duplicateFileNames.join(', ')}`);
    return { 
      files: [], 
      error: null,
      duplicates: duplicateFileNames
    };
  }
  
  // All files are valid, proceed with upload for non-duplicate files
  const fileUploadPromises = nonDuplicateFiles.map(async (file) => {
    const startTime = Date.now()
    try {
      // Sanitize the file name to ensure it's storage-compatible
      const originalName = file.name;
      const sanitizedName = sanitizeFileName(file.name);
      const fileIsImage = isImageFile(file.name);
      
      console.log(`[${new Date().toISOString()}] [User: ${user.id}] Sanitized filename: "${originalName}" → "${sanitizedName}" (${fileIsImage ? 'image' : 'document'})`);
      
      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .upload(`${user.business.id}/${sanitizedName}`, file, {
          cacheControl: '3600',
          upsert: false
        })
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
          path,
          isImage: fileIsImage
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
    return { files: null, error: "Failed to upload files", duplicates: duplicateFileNames }
  }
  
  // At this point, all uploads were successful, so we can safely cast
  const uploadedFiles = results
    .filter(r => r.success && r.path)
    .map((r) => {
      return {
        name: r.name,
        path: r.path!,
        size: r.size,
        isImage: r.isImage
      }
    })
  
  return { files: uploadedFiles, error: null, duplicates: duplicateFileNames }
}

// Queue uploaded files for parsing and save to parsed_documents table
const queueFilesForParsing = async (uploadedFiles: UploadedFile[], user: UserInfo) => {
  // Check if business exists
  if (!user.business || !user.business.id) {
    console.error(`[${new Date().toISOString()}] [User: ${user.id}] Business or business ID is undefined`)
    return { success: false, count: 0 }
  }
  
  // Filter out image files - they don't need parsing
  const documentFiles = uploadedFiles.filter(file => !isImageFile(file.name));
  
  if (!documentFiles.length) {
    return { success: true, count: 0 }
  }

  const supabase = await createClient()
  const startTime = Date.now()
  
  try {
    // Create entries in parsed_documents table for each file
    const insertPromises = documentFiles.map(async (file) => {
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
    
    console.log(`[${new Date().toISOString()}] [User: ${user.id}] Queued ${successCount}/${documentFiles.length} files for parsing in ${duration}ms`)
    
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
    
    // Check if user has a business
    if (!user.business || !user.business.id) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Business not found (${duration}ms)`)
      return NextResponse.json({ error: "Business not found. Please complete business setup first." }, { status: 400 })
    }
    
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
      return uploadFiles(
        filesToUpload,
        user
      ).then((uploadResult) => {
        const { error: uploadError, files: newlyUploadedFiles, duplicates } = uploadResult;
        const uploadEndTime = Date.now()
        
        if (uploadError || !newlyUploadedFiles) {
          const duration = Date.now() - startTime
          console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error uploading files (${duration}ms): ${uploadError}`)
          
          // Return with consistent response structure
          return NextResponse.json({
            files: [] as UploadedFile[],
            processing: { processed: 0, total: 0 },
            duplicates: [] as string[],
            error: uploadError
          }, { status: uploadError === "Business not found" ? 400 : 500 })
        }
        
        // Add newly uploaded files to the list
        allUploadedFiles = [...allUploadedFiles, ...newlyUploadedFiles]
        
        // Queue newly uploaded files for parsing
        const queueStartTime = Date.now()
        return queueFilesForParsing(newlyUploadedFiles, user)
          .then(({ success, count }) => {
            const queueEndTime = Date.now()
            
            console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Queued ${count}/${newlyUploadedFiles.length} files for parsing in ${queueEndTime - queueStartTime}ms`)
            
            // Automatically process the queued files
            if (success && count > 0) {
              return processQueuedFiles(user.business.id, requestId, user.id)
                .then((result) => {
                  processingResult = result
                  const duration = Date.now() - startTime
                  console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Upload completed in ${uploadEndTime - uploadStartTime}ms. Total request time: ${duration}ms`)
                  
                  // Return with success but also info about duplicates if any
                  return NextResponse.json({
                    files: allUploadedFiles,
                    processing: processingResult,
                    duplicates: (duplicates || []) as string[],
                    error: null
                  }, { status: 200 })
                })
            }
            
            const duration = Date.now() - startTime
            console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Upload completed in ${uploadEndTime - uploadStartTime}ms. Total request time: ${duration}ms`)
            
            // Return with success but also info about duplicates if any
            return NextResponse.json({
              files: allUploadedFiles,
              processing: processingResult,
              duplicates: (duplicates || []) as string[],
              error: null
            }, { status: 200 })
          })
      })
    } else {
      const duration = Date.now() - startTime
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] No files to upload. Total request time: ${duration}ms`)
      
      return NextResponse.json({ 
        files: allUploadedFiles,
        processing: processingResult,
        duplicates: [] as string[],
        error: null
      }, { status: 200 })
    }
  } catch (error) {
    const duration = Date.now() - startTime
    console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] Error processing file upload (${duration}ms):`, error)
    return NextResponse.json(
      { 
        files: [] as UploadedFile[],
        processing: { processed: 0, total: 0 },
        duplicates: [] as string[],
        error: "Failed to upload files" 
      },
      { status: 500 }
    )
  }
}

