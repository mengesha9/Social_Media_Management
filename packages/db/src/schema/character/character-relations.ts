import { relations } from "drizzle-orm";
import { usersTable } from "../user/user-schema";
import { charactersTable } from "./character-schema";
import { characterCurationPostsTable } from "./character-curation-schema";

export const characterRelations = relations(
  charactersTable,
  ({ one, many }) => ({
    user: one(usersTable, {
      fields: [charactersTable.userId],
      references: [usersTable.id],
    }),
    curationPosts: many(characterCurationPostsTable),
  })
);
