import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import officeparser from "officeparser";
import logger from "@squib/logger";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes for large files

export async function POST(req: NextRequest) {
  try {
    const { path } = await req.json();
    if (!path) {
      return NextResponse.json({ error: "Missing file path" }, { status: 400 });
    }

    const supabase = await createClient();
    
    const pathParts = path.split('/');
    const originalFilename = pathParts[pathParts.length - 1];
    const filenameWithoutExt = originalFilename.substring(0, originalFilename.lastIndexOf('.')) || originalFilename;
    
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("onboarding-context")
      .download(path);
      
    if (downloadError || !fileData) {
      logger.error(`[POST /api/tasks/parse-file] File not found: ${path}`, { path, downloadError });
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    
    const fileExtension = path.toLowerCase().split('.').pop() || '';
    let parsedContent = "";
    
    logger.info(`[POST /api/tasks/parse-file] Processing file: ${path} (${fileData.size} bytes)`, { path, fileSize: fileData.size });
    const startTime = Date.now();
    
    try {
      if (fileExtension === 'pdf') {
        const arrayBuffer = await fileData.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const data = await pdfParse(buffer);
        parsedContent = data.text || '';
      } 
      else if (fileExtension === 'docx') {
        const arrayBuffer = await fileData.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        parsedContent = await officeparser.parseOfficeAsync(buffer);
      }
      else if (fileExtension === 'txt') {
        parsedContent = await fileData.text();
      }
      else {
        parsedContent = await fileData.text();
      }
    } catch (parseError: Error | unknown) {
      logger.error(`[POST /api/tasks/parse-file] Error parsing file ${path}`, { path, parseError });
      parsedContent = `ERROR: Could not parse file. ${parseError instanceof Error ? parseError.message : 'Unknown error'}`;
    }
    
    const parsedDirectory = path.substring(0, path.lastIndexOf('/'));
    const parsedFilename = `${filenameWithoutExt}_parsed.txt`;
    const parsedPath = `${parsedDirectory}/${parsedFilename}`;
    
    const parsedBlob = new Blob([parsedContent], { type: 'text/plain' });
    const { error: uploadError } = await supabase.storage
      .from("onboarding-context")
      .upload(parsedPath, parsedBlob, {
        contentType: 'text/plain',
        cacheControl: '3600'
      });
      
    if (uploadError) {
      logger.error(`[POST /api/tasks/parse-file] Error uploading parsed file to ${parsedPath}`, { parsedPath, uploadError });
      return NextResponse.json({ error: "Failed to upload parsed file" }, { status: 500 });
    }
    
    const duration = Date.now() - startTime;
    logger.info(`[POST /api/tasks/parse-file] File processed in ${duration}ms: ${path} → ${parsedPath} (${parsedContent.length} chars)`, { 
      path, 
      parsedPath, 
      duration, 
      contentLength: parsedContent.length 
    });
    
    return NextResponse.json({ 
      success: true, 
      parsedPath,
      size: parsedContent.length,
      duration
    });
  } catch (error: Error | unknown) {
    logger.error(`[POST /api/tasks/parse-file] Error in file processing`, { error });
    return NextResponse.json({ 
      error: "Failed to process file",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
} 