import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { UserInfo } from "@/types/user"
import { type BusinessFile } from "@squib/db"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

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
      await supabase.storage
        .from("onboarding-context")
        .remove(filesToDelete.map((f) => f.path))
      console.log(
        `Files: ${filesToDelete.map((f) => f.path)} deleted from supabase`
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
      console.error("Error deleting files from supabase:", error)
      return { error: "Failed to delete files from supabase", data: files }
    }
  } else {
    console.log("No files to delete")
    return { error: null, data: files }
  }
}

const uploadFiles = async (files: File[], user: UserInfo) => {
  const supabase = await createClient()
  const fileUploadPromises = files.map(async (file) => {
    const { data, error } = await supabase.storage
      .from("onboarding-context")
      .upload(`${user.business.id}/${file.name}`, file)
    return { data, error, size: file.size, name: file.name }
  })
  const results = await Promise.all(fileUploadPromises)
  if (results.some((r) => r.error)) {
    return { files: null, error: "Failed to upload files" }
  }
  const uploadedFiles = results.map((r) => {
    return {
      name: r.name,
      path: r.data?.path,
      size: r.size,
    }
  })
  return { files: uploadedFiles, error: null }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const files = formData.getAll("files") as (File | string)[]
    const jsonFiles = files.map((file) => {
      if (typeof file === "string") {
        return JSON.parse(file) as BusinessFile
      } else {
        return file
      }
    })

    const parsedFiles = fileSchema.safeParse(jsonFiles)
    if (!parsedFiles.success) {
      console.error("Invalid files:", parsedFiles.error)
      return NextResponse.json(
        { error: "Invalid files", details: parsedFiles.error.flatten() },
        { status: 400 }
      )
    }

    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      console.error("Unauthorized:", authError)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // first lets determine if we need to delete any files
    const { error, data: filesToKeep } = await deleteFileFromSupabase(
      parsedFiles.data || [],
      user
    )

    if (error) {
      console.error("Error deleting files:", error)
      return NextResponse.json({ error }, { status: 500 })
    }

    // now lets upload any new files
    const filesToUpload: File[] = []
    const existingFiles: BusinessFile[] = []
    for (const file of filesToKeep || []) {
      if (file instanceof File) {
        filesToUpload.push(file)
      } else {
        existingFiles.push(file)
      }
    }

    if (filesToUpload.length > 0) {
      const { error: uploadError, files: uploadedFiles } = await uploadFiles(
        filesToUpload,
        user
      )
      if (uploadError || !uploadedFiles) {
        console.error("Error uploading files:", uploadError)
        return NextResponse.json({ error: uploadError }, { status: 500 })
      }
      return NextResponse.json(
        { files: [...uploadedFiles, ...existingFiles] },
        { status: 200 }
      )
    } else {
      console.error("No files to upload")
      return NextResponse.json({ files: filesToKeep }, { status: 200 })
    }
  } catch (error) {
    console.error("Error uploading files:", error)
    return NextResponse.json(
      { error: "Failed to upload files" },
      { status: 500 }
    )
  }
}
