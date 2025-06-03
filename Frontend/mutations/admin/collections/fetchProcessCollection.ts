"use server"

import { ProcessCollectionItem } from "@/types/collection"
import { db } from "@squib/db"

export const fetchProcessCollection = async (): Promise<{
  data: ProcessCollectionItem[]
  error: string | null
}> => {
  try {
    const processes = await db.query.processTable.findMany({
      with: {
        agent: true,
        business: true,
        user: true,
      },
    })

    return {
      data: processes as ProcessCollectionItem[],
      error: null,
    }
  } catch (error) {
    console.error(error)
    return {
      data: [],
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
