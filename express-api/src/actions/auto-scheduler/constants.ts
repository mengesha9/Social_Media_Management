import { actionsTable } from "@squib/db"
import type { Slot } from "./types"

export const SLOT_TYPE_TO_ACTION: Record<
  Slot["type"],
  (typeof actionsTable.type.enumValues)[number]
> = {
  original: "post",
  reply: "reply",
  comment: "comment",
  repost: "repost",
  engagement: "like",
}
