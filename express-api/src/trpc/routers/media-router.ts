import { actionsTable, and, db, eq, userMediaTable } from "@squib/db"
import logger from "@squib/logger"
import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import createClient from "../../utils/createClient"
import validateAgentAccess from "../../utils/validateAgentAccess"

const getMediaSchema = z.object({
  agentId: z.string(),
  status: z.string().optional(),
  type: z.string().optional(),
  actionType: z.string().optional(),
})

const updateActionMediaSchema = z.object({
  actionId: z.string(),
  mediaReferences: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      mimeType: z.string().optional(),
      path: z.string().optional(),
    }),
  ),
  mediaType: z.enum(["image", "video"]).default("image"),
})

export type MediaItem = {
  id: string
  url: string
  mimeType?: string
  path?: string
  actionId: string
  actionType: string
  actionStatus: string
  actionContent?: string
  createdAt: Date
  isVideo: boolean
  variationIndex?: number
}

async function getSignedUrl(supabase: any, path: string): Promise<string | null> {
  if (!supabase) return null

  try {
    const { data } = await supabase.storage.from("user-media").createSignedUrl(path, 126144000)
    return data?.signedUrl || null
  } catch (error) {
    logger.error("Error creating signed URL", { path, error })
    return null
  }
}

export const mediaRouter = router({
  getMedia: protectedProcedure.input(getMediaSchema).query(async ({ ctx, input }) => {
    const { agentId, status, type, actionType } = input

    if (!ctx.userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You must be logged in to view media",
      })
    }

    // Validate agent access with viewer role (can view media)
    const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
    if (!canAccess) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "You do not have permission to view this agent's media",
      })
    }

    try {
      const whereConditions = [eq(actionsTable.agentId, agentId)]

      if (status && status !== "all") {
        whereConditions.push(eq(actionsTable.status, status as any))
      }

      if (actionType && actionType !== "all") {
        whereConditions.push(eq(actionsTable.type, actionType as any))
      }

      const actions = await db.query.actionsTable.findMany({
        where: and(...whereConditions),
        orderBy: (actions, { desc }) => [desc(actions.createdAt)],
      })

      const supabase = createClient()
      const allMedia: MediaItem[] = []

      for (const action of actions) {
        const actionData = action.data as any

        // Process imageData
        if (actionData.imageData && Array.isArray(actionData.imageData)) {
          for (const media of actionData.imageData) {
            const isVideo = media.mimeType?.startsWith("video/") || false

            if (type === "video" && !isVideo) continue
            if (type === "image" && isVideo) continue
            if (
              !type ||
              type === "all" ||
              (type === "video" && isVideo) ||
              (type === "image" && !isVideo)
            ) {
              let signedUrl = media.url

              if (!signedUrl && media.path && supabase) {
                signedUrl = (await getSignedUrl(supabase, media.path)) || media.url
              }

              if (signedUrl) {
                allMedia.push({
                  id: media.id || `${action.id}-image-${allMedia.length}`,
                  url: signedUrl,
                  mimeType: media.mimeType,
                  path: media.path,
                  actionId: action.id,
                  actionType: action.type,
                  actionStatus: action.status,
                  actionContent:
                    typeof actionData.content === "string"
                      ? actionData.content
                      : actionData.content?.text || "",
                  createdAt: action.createdAt || new Date(),
                  isVideo,
                })
              }
            }
          }
        }

        // Process videoData
        if (actionData.videoData && Array.isArray(actionData.videoData)) {
          for (const media of actionData.videoData) {
            if (type === "image") continue
            if (type === "video" || !type || type === "all") {
              let signedUrl = media.url

              if (!signedUrl && media.path && supabase) {
                signedUrl = (await getSignedUrl(supabase, media.path)) || media.url
              }

              if (signedUrl) {
                allMedia.push({
                  id: media.id || `${action.id}-video-${allMedia.length}`,
                  url: signedUrl,
                  mimeType: media.mimeType,
                  path: media.path,
                  actionId: action.id,
                  actionType: action.type,
                  actionStatus: action.status,
                  actionContent:
                    typeof actionData.content === "string"
                      ? actionData.content
                      : actionData.content?.text || "",
                  createdAt: action.createdAt || new Date(),
                  isVideo: true,
                })
              }
            }
          }
        }

        // Process variations
        if (actionData.variations && Array.isArray(actionData.variations)) {
          for (let index = 0; index < actionData.variations.length; index++) {
            const variation = actionData.variations[index]
            if (variation.imageData && Array.isArray(variation.imageData)) {
              for (const media of variation.imageData) {
                const isVideo = media.mimeType?.startsWith("video/") || false

                if (type === "video" && !isVideo) continue
                if (type === "image" && isVideo) continue
                if (
                  !type ||
                  type === "all" ||
                  (type === "video" && isVideo) ||
                  (type === "image" && !isVideo)
                ) {
                  let signedUrl = media.url

                  if (!signedUrl && media.path && supabase) {
                    signedUrl = (await getSignedUrl(supabase, media.path)) || media.url
                  }

                  if (signedUrl) {
                    allMedia.push({
                      id: media.id || `${action.id}-variation-${index}-${allMedia.length}`,
                      url: signedUrl,
                      mimeType: media.mimeType,
                      path: media.path,
                      actionId: action.id,
                      actionType: action.type,
                      actionStatus: action.status,
                      actionContent: variation.content || "",
                      createdAt: action.createdAt || new Date(),
                      isVideo,
                      variationIndex: index,
                    })
                  }
                }
              }
            }
          }
        }
      }

      // Sort by creation date descending
      allMedia.sort((a, b) => {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })

      return {
        media: allMedia,
        total: allMedia.length,
      }
    } catch (error) {
      logger.error("Error fetching agent media", {
        agentId,
        userId: ctx.userId,
        error: error instanceof Error ? error.message : String(error),
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch media",
      })
    }
  }),

  getUserMedia: protectedProcedure
    .input(z.object({ agentId: z.string() }))
    .query(async ({ ctx, input }) => {
      const { agentId } = input

      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in to view media",
        })
      }

      // Validate agent access with viewer role
      const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
      if (!canAccess) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You do not have permission to view this agent's media",
        })
      }

      try {
        // Fetch user media from user_media table
        const userMedia = await db.query.userMediaTable.findMany({
          where: eq(userMediaTable.userId, ctx.userId),
          orderBy: (media, { desc }) => [desc(media.createdAt)],
        })

        // Generate signed URLs for each media file
        const supabase = createClient()
        const mediaWithUrls = []

        for (const media of userMedia) {
          let signedUrl = null
          if (media.path && supabase) {
            signedUrl = await getSignedUrl(supabase, media.path)
          }

          if (signedUrl) {
            mediaWithUrls.push({
              id: media.id,
              url: signedUrl,
              mimeType: media.mimeType,
              path: media.path,
              name: media.name,
              size: media.size,
              createdAt: media.createdAt,
              isVideo: media.mimeType?.startsWith("video/") || false,
              // Mark as user media (not attached to any action)
              actionId: null,
              actionType: null,
              actionStatus: null,
              actionContent: null,
            })
          }
        }

        return {
          media: mediaWithUrls,
          total: mediaWithUrls.length,
        }
      } catch (error) {
        logger.error("Error fetching user media", {
          agentId,
          userId: ctx.userId,
          error: error instanceof Error ? error.message : String(error),
        })

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to fetch user media",
        })
      }
    }),

  deleteUserMedia: protectedProcedure
    .input(z.object({ mediaId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { mediaId } = input

      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in to delete media",
        })
      }

      try {
        // Get the media item to verify ownership
        const media = await db.query.userMediaTable.findFirst({
          where: eq(userMediaTable.id, mediaId),
        })

        if (!media) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Media not found",
          })
        }

        // Verify that the user owns this media
        if (media.userId !== ctx.userId) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "You do not have permission to delete this media",
          })
        }

        // Delete from storage
        const supabase = createClient()
        if (media.path) {
          const { error: storageError } = await supabase.storage
            .from("user-media")
            .remove([media.path])

          if (storageError) {
            logger.error("Error deleting file from storage", {
              mediaId,
              path: media.path,
              error: storageError,
            })
            // Continue with database deletion even if storage deletion fails
          }
        }

        // Delete from database
        await db.delete(userMediaTable).where(eq(userMediaTable.id, mediaId))

        return { success: true }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }

        logger.error("Error deleting user media", {
          mediaId,
          userId: ctx.userId,
          error: error instanceof Error ? error.message : String(error),
        })

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete media",
        })
      }
    }),

  updateMedia: protectedProcedure
    .input(updateActionMediaSchema)
    .mutation(async ({ ctx, input }) => {
      const { actionId, mediaReferences, mediaType } = input

      if (!ctx.userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "You must be logged in to update media",
        })
      }

      try {
        // Get the action
        const action = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, actionId),
        })

        if (!action) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Action not found",
          })
        }

        // Validate agent access with member role (required for mutations)
        const canAccess = await validateAgentAccess(action.agentId, ctx.userId, "member")
        if (!canAccess) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "You do not have permission to update this agent's media",
          })
        }

        // Check if action is already approved
        if (action.status === "approved") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Cannot edit approved actions",
          })
        }

        // Update the appropriate media field
        const updatedData = { ...action.data } as any

        if (mediaType === "image") {
          updatedData.imageData = mediaReferences

          // For LinkedIn, update content structure when adding/removing images
          if (action.client === "linkedin" && updatedData.content) {
            if (mediaReferences.length > 0) {
              updatedData.content = {
                type: "image",
                url: mediaReferences.map((ref) => ref.url),
                text: updatedData.content.text || updatedData.content,
              }
            } else {
              updatedData.content = {
                type: "text",
                text:
                  typeof updatedData.content === "string"
                    ? updatedData.content
                    : updatedData.content.text,
              }
            }
          }
        } else {
          updatedData.videoData = mediaReferences
        }

        // Update the action
        await db
          .update(actionsTable)
          .set({
            data: updatedData,
            updatedAt: new Date(),
          })
          .where(eq(actionsTable.id, actionId))

        return { success: true }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }

        logger.error("Error updating action media", {
          actionId,
          userId: ctx.userId,
          error: error instanceof Error ? error.message : String(error),
        })

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update action media",
        })
      }
    }),
})
