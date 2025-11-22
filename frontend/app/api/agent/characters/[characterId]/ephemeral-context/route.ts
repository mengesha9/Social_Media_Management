import { NextRequest, NextResponse } from "next/server"
import { db, charactersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { getUserInfo } from "@/fetches/user/getUserInfo"

/**
 * GET /api/agent/characters/[characterId]/ephemeral-context
 * Fetch active ephemeral context for a character
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  try {
    const characterId = (await params).characterId
    
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch character
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId))
      .limit(1)

    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 })
    }

    // Check ownership
    if (character.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if context exists and is not expired
    if (character.ephemeralContext) {
      const expiresAt = new Date(character.ephemeralContext.expiresAt)
      const now = new Date()

      if (expiresAt > now) {
        return NextResponse.json({
          context: {
            text: character.ephemeralContext.text,
            expiresAt: character.ephemeralContext.expiresAt,
          },
        })
      } else {
        // Clear expired context
        await db
          .update(charactersTable)
          .set({ ephemeralContext: null })
          .where(eq(charactersTable.id, characterId))
      }
    }

    return NextResponse.json({ context: null })
  } catch (error) {
    console.error("Error fetching ephemeral context:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}

/**
 * POST /api/agent/characters/[characterId]/ephemeral-context
 * Save ephemeral context for a character
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  try {
    const characterId = (await params).characterId
    
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch character
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId))
      .limit(1)

    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 })
    }

    // Check ownership
    if (character.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Parse request body
    const body = await req.json()
    const { text, durationDays } = body

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Invalid text" }, { status: 400 })
    }

    if (!durationDays || typeof durationDays !== "number" || durationDays < 1) {
      return NextResponse.json({ error: "Invalid duration" }, { status: 400 })
    }

    // Calculate expiration date
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + durationDays * 24 * 60 * 60 * 1000)

    // Update character with ephemeral context
    await db
      .update(charactersTable)
      .set({
        ephemeralContext: {
          text,
          createdAt: createdAt.toISOString(),
          expiresAt: expiresAt.toISOString(),
          usedInPosts: [],
        },
      })
      .where(eq(charactersTable.id, characterId))

    return NextResponse.json({
      success: true,
      context: {
        text,
        createdAt: createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
      },
    })
  } catch (error) {
    console.error("Error saving ephemeral context:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}

/**
 * DELETE /api/agent/characters/[characterId]/ephemeral-context
 * Clear ephemeral context for a character
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  try {
    const characterId = (await params).characterId
    
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch character
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId))
      .limit(1)

    if (!character) {
      return NextResponse.json({ error: "Character not found" }, { status: 404 })
    }

    // Check ownership
    if (character.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Clear ephemeral context
    await db
      .update(charactersTable)
      .set({ ephemeralContext: null })
      .where(eq(charactersTable.id, characterId))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error clearing ephemeral context:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    )
  }
}

