import getTemplates from "@/lib/database/templates/getTemplates"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const templates = await getTemplates()
  return NextResponse.json(templates)
}
