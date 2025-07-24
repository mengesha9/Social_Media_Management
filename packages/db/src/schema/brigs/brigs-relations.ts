import { relations } from "drizzle-orm"
import { brigsTable } from "./brigs-schema"
import { charactersTable } from "../character/character-schema"

export const brigsRelations = relations(brigsTable, ({ one }) => ({
  character: one(charactersTable, {
    fields: [brigsTable.characterId],
    references: [charactersTable.id],
  }),
}))
