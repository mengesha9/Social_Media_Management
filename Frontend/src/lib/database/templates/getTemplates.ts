import { db } from "@/db"
import { asc, eq } from "drizzle-orm"
import { desc } from "drizzle-orm"
import { templatesTable } from "@/db/schema"

export default async function getTemplates(
  options = {
    limit: 10,
    sortBy: "createdAt" as string,
    sortOrder: "desc" as "desc" | "asc",
    withCharacter: false,
    includeHot: false,
    id: undefined as string | undefined,
    type: undefined as string[] | undefined,
  } as {
    limit?: number
    sortBy?: string
    sortOrder?: "desc" | "asc"
    withCharacter?: boolean
    includeHot?: boolean
    id?: string
    type?: string[]
  }
) {
  try {
    if (options.id) {
      const template = await db.query.templatesTable.findFirst({
        where: eq(templatesTable.id, options.id),
        with: { character: true },
      })
      return template
    }

    const templates = await db.query.templatesTable.findMany({
      // will need filters
      with: options?.withCharacter ? { character: true } : undefined,
      limit: options.limit,
      orderBy: [
        options.sortOrder === "desc"
          ? desc(
              options.sortBy === "createdAt"
                ? templatesTable.createdAt
                : templatesTable.updatedAt
            )
          : asc(
              options.sortBy === "createdAt"
                ? templatesTable.createdAt
                : templatesTable.updatedAt
            ),
      ],
    })

    return templates
  } catch (error) {
    console.error(error)
    return null
  }
}
