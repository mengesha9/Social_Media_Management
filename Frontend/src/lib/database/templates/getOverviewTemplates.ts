import { db } from "@/db"
import { templatesTable } from "@/db/schema/template/template-schema"
import { Template } from "@/lib/types/template"
import { eq, notInArray } from "drizzle-orm"

export default async function getOverviewTemplates() {
  try {
    const hotTemplates = await db.query.templatesTable.findMany({
      where: eq(templatesTable.isHot, true),
      limit: 5,
    })

    const hotIds = hotTemplates.map((template) => template.id)

    const recentTemplates = await db.query.templatesTable.findMany({
      where: notInArray(templatesTable.id, hotIds),
      limit: 6,
    })

    const templates = {
      hot: hotTemplates as Template[],
      recent: recentTemplates as Template[],
    }
    return templates
  } catch (error) {
    console.error("Error fetching templates:", error)
    return null
  }
}
