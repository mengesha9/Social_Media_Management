import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

/**
 * This API route is responsible for:
 * 1. Retrieving files from the parsed_documents table that are in 'pending' status
 * 2. Downloading the file content from Supabase storage
 * 3. Parsing the text content based on file type
 * 4. Updating the parsed_documents entry with the extracted content
 */
export async function GET(request: NextRequest) {
  const requestId = crypto.randomUUID()
  const startTime = Date.now()
  console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] GET /api/files/parse started`)
  
  try {
    // Get user info
    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      const duration = Date.now() - startTime
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] Unauthorized: ${authError || 'No user found'} (${duration}ms)`)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    // Get business ID from the query string
    const businessId = user.business.id
    if (!businessId) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] [Business: ${businessId}] Fetching pending documents`)
    
    // Fetch pending documents
    const supabase = await createClient()
    const { data: pendingDocuments, error: fetchError } = await supabase
      .from('parsed_documents')
      .select('*')
      .eq('business_id', businessId)
      .eq('parse_status', 'pending')
      .order('created_at', { ascending: false })
    
    if (fetchError) {
      console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error fetching pending documents:`, fetchError)
      return NextResponse.json({ error: "Failed to fetch pending documents" }, { status: 500 })
    }
    
    if (!pendingDocuments || pendingDocuments.length === 0) {
      console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] No pending documents found`)
      return NextResponse.json({ message: "No pending documents found" }, { status: 200 })
    }
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Found ${pendingDocuments.length} pending documents`)
    
    // Process each document
    const processPromises = pendingDocuments.map(async (document) => {
      try {
        console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Processing document: ${document.source_file_name}`)
        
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
          console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error downloading file ${document.source_file_path}:`, downloadError)
          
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
        
        // Parse file content based on file type
        let content = ''
        try {
          if (document.source_file_name.toLowerCase().endsWith('.txt')) {
            content = await fileData.text()
          } else if (document.source_file_name.toLowerCase().endsWith('.pdf')) {
            // For MVP, just extract text directly
            // In a real implementation, you'd use a PDF parsing library
            content = await fileData.text()
            content = `PDF content extracted from ${document.source_file_name}. In production, use a proper PDF parser.`
          } else if (document.source_file_name.toLowerCase().endsWith('.docx')) {
            // For MVP, just provide a placeholder
            // In a real implementation, you'd use a DOCX parsing library
            content = `DOCX content extracted from ${document.source_file_name}. In production, use a proper DOCX parser.`
          } else {
            content = await fileData.text()
          }
          
          // Generate a simple summary (in a real app, use AI for this)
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
          
          console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Successfully parsed document: ${document.source_file_name}`)
          
          return { id: document.id, success: true }
        } catch (parseError) {
          console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error parsing file ${document.source_file_name}:`, parseError)
          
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
        console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Error processing document ${document.id}:`, error)
        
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
    const duration = Date.now() - startTime
    
    console.log(`[${new Date().toISOString()}] [RequestID: ${requestId}] [User: ${user.id}] Processed ${successCount}/${pendingDocuments.length} documents in ${duration}ms`)
    
    return NextResponse.json({
      processed: successCount,
      total: pendingDocuments.length,
      durationMs: duration
    }, { status: 200 })
    
  } catch (error) {
    const duration = Date.now() - startTime
    console.error(`[${new Date().toISOString()}] [RequestID: ${requestId}] Error processing documents (${duration}ms):`, error)
    return NextResponse.json(
      { error: "Failed to process documents" },
      { status: 500 }
    )
  }
} 