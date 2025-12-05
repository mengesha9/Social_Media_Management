import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { InferSelectModel, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

export const runtime = "nodejs"

const fileMetaSchema = z.object({
  name: z.string(),
  size: z.number(),
})

export async function POST(req: NextRequest) {
  let user: any = null
  let json: any = null

  try {
    const { data: userData, error: authError } = await getUserInfo({ withOnboarding: true })
    user = userData

    json = await req.json()
    const { agentId, files } = json

    if (!agentId) {
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

    const onboarding = user?.onboarding?.find(
      (o: InferSelectModel<typeof onboardingTable>) => o.agentId === agentId,
    )
    if (authError || !user || !onboarding?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const filesInput = z.array(fileMetaSchema).safeParse(files)
    if (!filesInput.success) {
      logger.error("Invalid files input for signed upload", {
        endpoint: "/api/files/signed-upload",
        method: "POST",
        agentId,
        userId: user?.id,
        validationError: filesInput.error.message,
      })
      return NextResponse.json({ error: "Invalid input" }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: existing } = await supabase.storage.from("onboarding-context").list(onboarding.id)
    const existingNames = new Set((existing || []).map((f) => f.name.toLowerCase()))

    const signedUrls: {
      url: string
      token: string
      path: string
      name: string
      size: number
    }[] = []
    const duplicates: string[] = []

    for (const f of filesInput.data) {
      if (existingNames.has(f.name.toLowerCase())) {
        duplicates.push(f.name)
        continue
      }
      const path = `${onboarding.id}/${f.name}`
      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .createSignedUploadUrl(path)
      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "Failed to create signed url" },
          { status: 500 },
        )
      }
      signedUrls.push({
        url: data.signedUrl,
        token: data.token,
        path,
        name: f.name,
        size: f.size,
      })
    }

    return NextResponse.json({ signedUrls, duplicates, error: null })
  } catch (err) {
    logger.error("Server error in signed upload endpoint", {
      endpoint: "/api/files/signed-upload",
      method: "POST",
      error: err instanceof Error ? err.message : String(err),
      agentId: json?.agentId,
      userId: user?.id,
    })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
