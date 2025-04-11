import { relations } from "drizzle-orm"
import { templatesTable } from "./template-schema"
import { charactersTable } from "../character/character-schema"

export const templatesTableRelations = relations(templatesTable, ({ one }) => ({
  character: one(charactersTable, {
    fields: [templatesTable.character],
    references: [charactersTable.id],
  }),
}))
