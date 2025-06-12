import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  index,
} from "drizzle-orm/pg-core"

type TweetMedia = {
  thumbnailUrl?: string
  type: "PHOTO" | "VIDEO" | "GIF"
  url: string
}

export const tweetDumpTable = pgTable(
  "tweet_dump",
  {
    id: text("id").primaryKey().notNull(),
    postedAt: timestamp("posted_at").notNull(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    media: jsonb("media").$type<TweetMedia[]>(),

    bookmarkCount: integer("bookmark_count"),
    likeCount: integer("like_count"),
    quoteCount: integer("quote_count"),
    replyCount: integer("reply_count"),
    retweetCount: integer("retweet_count"),
    viewCount: integer("view_count"),

    authorId: text("author_id").notNull(),
    url: text("url").notNull(),

    quotedTweetId: text("quoted_tweet_id"),

    fullText: text("full_text").notNull().default(""),
  },
  (table) => ({
    idAuthorUnique: unique().on(table.id, table.authorId),
    authorIdIdx: index("tweet_dump_author_id_idx").on(table.authorId),
  })
)
