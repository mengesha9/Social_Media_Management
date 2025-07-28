import { NextResponse } from "next/server"
import { db, brigsTable, eq, inArray } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function GET() {
  try {
    const { data, error } = await getUserInfo({ withCharacters: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    // Get all character IDs
    const characterIds = (data as any).characters?.map((character: any) => character.id) || []
    
    // Fetch brigs for all character IDs
    const brigs = await db.query.brigsTable.findMany({
      where: inArray(brigsTable.characterId, characterIds),
    })

    return NextResponse.json({ data: brigs, error: null })
  } catch (error) {
    console.error("Error fetching brigs:", error)
    return NextResponse.json({ error: "Failed to fetch brigs" }, { status: 500 })
  }
}
