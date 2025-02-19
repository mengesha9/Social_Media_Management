import { Hono } from "hono"
import { zValidator } from "@hono/zod-validator"

import {
  agentCreateSchema,
  agentBackgroundSchema,
  agentProfileSchema,
  agentVoiceSchema,
  agentAdvanceSchema,
} from "@/features/agents/lib/schemas"
import { db } from "@/lib/utils/firebase/firebase"

import {
  collection,
  addDoc,
  doc,
  updateDoc,
  getDocs,
  getDoc,
  QueryDocumentSnapshot,
  serverTimestamp,
} from "firebase/firestore"
import { z } from "zod"

const app = new Hono()

  /**
   * POST /create-agent
   * Creates a new agent within the database.
   */
  .post("/create-agent", zValidator("json", agentCreateSchema), async (c) => {
    const data = c.req.valid("json")

    try {
      // Create the main agent document with the correct structure
      const agentRef = await addDoc(collection(db, "agents"), {
        // Store agent data at top level
        name: data.name,
        clients: data.clients,
        plugins: data.plugins,
        topics: data.topics,
        system: data.system,
        adjectives: data.adjectives,
        style: data.style,
        modelProvider: data.modelProvider,
        settings: data.settings,
        bio: data.bio,
        lore: data.lore,
        knowledge: data.knowledge,
        messageExamples: data.messageExamples,
        postExamples: data.postExamples,
        agentId: data.agentId,
        // Ensure background data is stored
        linkedIn: data.linkedIn || "",
        website: data.website || "",

        // Additional metadata
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),

        // Status tracking
        status: {
          active: true,
          lastActive: serverTimestamp(),
          healthCheck: serverTimestamp(),
          platformStatus: {},
          runningState: "running",
          platforms: data.clients,
        },
      })

      // Create analytics subcollection
      await addDoc(collection(db, `agents/${agentRef.id}/analytics`), {
        postCount: 0,
        replyCount: 0,
        engagementRate: 0,
        timestamp: serverTimestamp(),
        platformMetrics: data.clients.reduce(
          (acc, platform) => ({
            ...acc,
            [platform]: {
              posts: 0,
              replies: 0,
              engagement: 0,
            },
          }),
          {}
        ),
      })

      // Return the API-compatible format
      const apiResponse = {
        message: "Agent Created Successfully",
        agentId: agentRef.id,
        success: true,
      }

      return c.json(apiResponse, 200)
    } catch (e) {
      console.error("Error creating agent:", e)
      return c.json(
        {
          message: "Failed to create agent",
          error: (e as Error).message,
          success: false,
        },
        500
      )
    }
  })

  /**
   * GET /agents
   * Fetches all agents from the agents collection.
   */
  .get("/agents", async (c) => {
    try {
      const querySnapshot = await getDocs(collection(db, "agents"))
      const agents = await Promise.all(
        querySnapshot.docs.map(async (doc: QueryDocumentSnapshot) => {
          const data = doc.data()
          // Get latest analytics
          const analyticsQuery = await getDocs(
            collection(db, `agents/${doc.id}/analytics`)
          )
          const latestAnalytics = analyticsQuery.docs[0]?.data() || null

          return {
            id: doc.id,
            ...data,
            analytics: latestAnalytics,
          }
        })
      )

      return c.json(
        {
          message: "Agents Fetched Successfully",
          data: agents,
          success: true,
        },
        200
      )
    } catch (e) {
      console.error("Error fetching agents:", e)
      return c.json(
        {
          message: "Failed to fetch agents",
          error: (e as Error).message,
          success: false,
        },
        500
      )
    }
  })

  /**
   * GET /agents/:id
   * Fetches a specific agent by ID.
   */
  .get(
    "/agents/:id",
    zValidator("param", z.object({ id: z.string() })),
    async (c) => {
      const id = c.req.valid("param").id

      try {
        const agentDoc = await getDoc(doc(db, "agents", id))

        if (!agentDoc.exists()) {
          return c.json({ message: "Agent not found", success: false }, 404)
        }

        // Get latest analytics
        const analyticsQuery = await getDocs(
          collection(db, `agents/${id}/analytics`)
        )
        const latestAnalytics = analyticsQuery.docs[0]?.data() || null

        return c.json(
          {
            message: "Agent fetched successfully",
            data: {
              id: agentDoc.id,
              ...agentDoc.data(),
              analytics: latestAnalytics,
            },
            success: true,
          },
          200
        )
      } catch (e) {
        console.error("Error fetching agent:", e)
        return c.json(
          {
            message: "Failed to fetch agent",
            error: (e as Error).message,
            success: false,
          },
          500
        )
      }
    }
  )

  /**
   * PATCH /update-agent/:id
   * Updates an agent's configuration and status.
   */
  .patch(
    "/update-agent/:id",
    zValidator("param", z.object({ id: z.string() })),
    zValidator(
      "json",
      z.object({
        background: agentBackgroundSchema.optional(),
        profile: agentProfileSchema.optional(),
        voice: agentVoiceSchema.optional(),
        advance: agentAdvanceSchema.optional(),
      })
    ),
    async (c) => {
      const id = c.req.valid("param").id
      const data = c.req.valid("json")

      try {
        const agentRef = doc(db, "agents", id)
        const updateData: any = {
          updatedAt: serverTimestamp(),
        }

        if (data.background) {
          updateData.linkedIn = data.background.linkedIn
          updateData.website = data.background.website
        }

        if (data.profile) {
          updateData.name = data.profile.name
          updateData.bio = data.profile.bio
          updateData.system = data.profile.description
          updateData.lore = data.profile.lore
          updateData.postExamples = data.profile.postExamples
        }

        if (data.voice) {
          updateData.adjectives = data.voice.adjectives
          updateData.knowledge = data.voice.knowledge
          updateData.topics = data.voice.topics
          updateData.style = {
            all: data.voice.style,
            chat: [],
            post: [],
          }
        }

        if (data.advance) {
          updateData["settings.model"] = data.advance.model
          updateData["settings.POST_INTERVAL_MIN"] =
            data.advance.postRange.min.toString()
          updateData["settings.POST_INTERVAL_MAX"] =
            data.advance.postRange.max.toString()
        }

        await updateDoc(agentRef, updateData)

        return c.json(
          {
            message: "Agent updated successfully",
            success: true,
          },
          200
        )
      } catch (e) {
        console.error("Error updating agent:", e)
        return c.json(
          {
            message: "Failed to update agent",
            error: (e as Error).message,
            success: false,
          },
          500
        )
      }
    }
  )

  /**
   * PATCH /agents/:id/status
   * Updates an agent's running state.
   */
  .patch(
    "/agents/:id/status",
    zValidator("param", z.object({ id: z.string() })),
    zValidator(
      "json",
      z.object({
        runningState: z.enum(["running", "stopped", "error", "disabled"]),
        agentId: z.string(),
        status: z.object({
          active: z.boolean(),
          lastActive: z.string(),
        }),
      })
    ),
    async (c) => {
      const id = c.req.valid("param").id
      const { runningState, agentId, status } = c.req.valid("json")

      try {
        const agentRef = doc(db, "agents", id)

        await updateDoc(agentRef, {
          agentId,
          "status.runningState": runningState,
          "status.active": status.active,
          "status.lastActive": status.lastActive,
          updatedAt: serverTimestamp(),
        })

        return c.json(
          {
            message: "Agent status updated successfully",
            success: true,
          },
          200
        )
      } catch (e) {
        console.error("Error updating agent status:", e)
        return c.json(
          {
            message: "Failed to update agent status",
            error: (e as Error).message,
            success: false,
          },
          500
        )
      }
    }
  )

export default app
