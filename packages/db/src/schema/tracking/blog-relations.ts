import { relations } from "drizzle-orm"
import { blogTable } from "./blog-schema"
import { usersTable } from "../user/user-schema"

export const blogRelations = relations(blogTable, ({ one }) => ({
  author: one(usersTable, {
    fields: [blogTable.authorId],
    references: [usersTable.id],
  }),
}))

// export const userBlogRelations = relations(usersTable, ({ many }) => ({
//   blogPosts: many(blogTable),
// }));
