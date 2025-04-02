import { NextResponse } from "next/server"
import { supabase } from "@/lib/supabase/client"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    const { data, error } = await supabase
      .from("page_content")
      .select("*")
      .eq("page_slug", slug)
      .order("section_position", { ascending: true })
      .order("content_position", { ascending: true })

    if (error) {
      console.error(`Error fetching docs for ${slug}:`, error)
      return NextResponse.json(
        { error: `Failed to fetch ${slug} content` },
        { status: 500 }
      )
    }

    return NextResponse.json({ data })
  } catch (error) {
    console.error("Error in docs API route:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
