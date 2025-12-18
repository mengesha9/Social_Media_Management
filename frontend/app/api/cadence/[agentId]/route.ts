/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.analytics.getCadence.query()` instead.
 * See: frontend/fetches/analytics/getCadenceSnapshot.ts → getCadenceSnapshot()
 */

import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params

  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.analytics.getCadence.query()",
      migration: "See: frontend/fetches/analytics/getCadenceSnapshot.ts",
      agentId,
    },
    { status: 410 }, // 410 Gone - resource is no longer available
  )
}
