import { db } from "@/db"
import { eq } from "drizzle-orm"
import { templatesTable } from "@/db/schema/template/template-schema"

export default async function getTemplate(template_id: string) {
  try {
    const template = await db.query.templatesTable.findFirst({
      where: eq(templatesTable.id, template_id),
      with: { character: true },
    })
    return template || null
  } catch (error) {
    console.error(error)
    return null
  }
}
