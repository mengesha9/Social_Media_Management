import { relations } from "drizzle-orm"
import { usersTable } from "../user/user-schema"
import { blogTable } from "./blog-schema"

export const blogRelations = relations(blogTable, ({ one }) => ({
  author: one(usersTable, {
    fields: [blogTable.authorId],
    references: [usersTable.id],
  }),
}))

// leaving this here to show an example. We already defined relations on usersTable in user-relations.ts
// redefining it will cause everything to break and there will be no error message. Dont do it.
// export const userBlogRelations = relations(usersTable, ({ many }) => ({
//   blogPosts: many(blogTable),
// }));
