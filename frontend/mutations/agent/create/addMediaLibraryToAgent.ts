"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { agentsTable, db, eq, imageUploadsTable, InferSelectModel } from "@squib/db"

/**
 * Add media from user's media library to agent's knowledge base (image_uploads table)
 * This allows the media to be attached to posts
 */
export async function addMediaLibraryToAgent(
  mediaItems: { name: string; path: string; size: number }[],
  agentId: string,
) {
  try {
    const { data: user, error: userError } = await getUserInfo({
      withAgents: true,
      withAgencyRole: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    // Validate agency access - requires admin role to modify knowledge
    const hasAccess = await validateAgentAccess(agentId, user.id, "admin")
    if (!hasAccess) {
      return { data: null, error: "You do not have permission to modify this agent's knowledge" }
    }

    const foundAgent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!foundAgent) {
      return { data: null, error: "Agent not found" }
    }

    // Get existing images to check for duplicates
    const existingImages = await db.query.imageUploadsTable.findMany({
      where: eq(imageUploadsTable.agentId, agentId),
    })

    // Get Supabase admin client for file operations
    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
      return {
        data: null,
        error: adminError || "Failed to create admin client",
      }
    }

    // Check if any of these paths already exist in the agent's knowledge base
    // to avoid duplicates
    const existingPaths = existingImages.map((img) => img.path)
    const itemsToCopy: Array<{ name: string; path: string; size: number; newPath: string }> = []

    for (const item of mediaItems) {
      // Check if this exact path already exists
      if (existingPaths.includes(item.path)) {
        continue
      }

      // Generate new path in agent-create-files bucket
      const timestamp = Date.now()
      const fileName = item.name.replace(/[^a-zA-Z0-9.-]/g, "_")
      const newPath = `${foundAgent.id}/${fileName}-${timestamp}`

      itemsToCopy.push({
        name: item.name,
        path: item.path,
        size: item.size,
        newPath,
      })
    }

    if (itemsToCopy.length === 0) {
      // All items already exist, just return the existing ones with signed URLs
      const existingMatches = existingImages.filter((img) =>
        mediaItems.some((item) => item.path === img.path),
      )

      const matchesWithUrls = await Promise.all(
        existingMatches.map(async (img) => {
          const { data: signedUrlData } = await supabase.storage
            .from("agent-create-files")
            .createSignedUrl(img.path, 126144000) // 4 years expiry

          return {
            id: img.id,
            name: img.name,
            path: img.path,
            size: img.size,
            signedUrl: signedUrlData?.signedUrl,
          }
        }),
      )

      return {
        data: matchesWithUrls,
        error: null,
      }
    }

    // Copy files from user-media to agent-create-files bucket
    const copiedItems: Array<{ name: string; path: string; size: number }> = []

    for (const item of itemsToCopy) {
      try {
        // Download file from user-media bucket
        const { data: fileData, error: downloadError } = await supabase.storage
          .from("user-media")
          .download(item.path)

        if (downloadError || !fileData) {
          console.error(
            `[addMediaLibraryToAgent] Failed to download from user-media: ${item.path}`,
            downloadError,
          )
          continue
        }

        // Upload to agent-create-files bucket
        const { error: uploadError } = await supabase.storage
          .from("agent-create-files")
          .upload(item.newPath, fileData, {
            contentType: fileData.type,
            upsert: false,
          })

        if (uploadError) {
          console.error(
            `[addMediaLibraryToAgent] Failed to upload to agent-create-files: ${item.newPath}`,
            uploadError,
          )
          continue
        }

        copiedItems.push({
          name: item.name,
          path: item.newPath,
          size: item.size,
        })
      } catch (error) {
        console.error(`[addMediaLibraryToAgent] Error copying file ${item.path}:`, error)
        continue
      }
    }

    if (copiedItems.length === 0) {
      // Check if all items already existed
      const existingMatches = existingImages.filter((img) =>
        mediaItems.some((item) => item.path === img.path),
      )

      if (existingMatches.length > 0) {
        // All requested items already exist, generate signed URLs
        const matchesWithUrls = await Promise.all(
          existingMatches.map(async (img) => {
            const { data: signedUrlData } = await supabase.storage
              .from("agent-create-files")
              .createSignedUrl(img.path, 126144000) // 4 years expiry

            return {
              id: img.id,
              name: img.name,
              path: img.path,
              size: img.size,
              signedUrl: signedUrlData?.signedUrl,
            }
          }),
        )

        return {
          data: matchesWithUrls,
          error: null,
        }
      }

      return {
        data: null,
        error: "Failed to copy media files to agent storage",
      }
    }

    // Insert copied files into database
    const insertedRows = (await db
      .insert(imageUploadsTable)
      .values(
        copiedItems.map((item) => ({
          name: item.name,
          path: item.path,
          size: item.size,
          agentId: foundAgent.id,
        })),
      )
      .returning({
        id: imageUploadsTable.id,
        name: imageUploadsTable.name,
        path: imageUploadsTable.path,
        size: imageUploadsTable.size,
      })) as {
      id: string
      name: string
      path: string
      size: number
    }[]

    // Generate signed URLs for the newly inserted images
    const insertedWithUrls = await Promise.all(
      insertedRows.map(async (row) => {
        const { data: signedUrlData } = await supabase.storage
          .from("agent-create-files")
          .createSignedUrl(row.path, 126144000) // 4 years expiry

        return {
          id: row.id,
          name: row.name,
          path: row.path,
          size: row.size,
          signedUrl: signedUrlData?.signedUrl,
        }
      }),
    )

    // Also include any items that already existed (matching original paths from user-media)
    const existingMatches = await Promise.all(
      existingImages
        .filter((img) => mediaItems.some((item) => item.path === img.path))
        .map(async (img) => {
          const { data: signedUrlData } = await supabase.storage
            .from("agent-create-files")
            .createSignedUrl(img.path, 126144000) // 4 years expiry

          return {
            id: img.id,
            name: img.name,
            path: img.path,
            size: img.size,
            signedUrl: signedUrlData?.signedUrl,
          }
        }),
    )

    const allResults = [...existingMatches, ...insertedWithUrls]

    return { data: allResults, error: null }
  } catch (error) {
    return { data: null, error: "Error adding media to agent knowledge base" }
  }
}
