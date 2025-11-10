import { format } from "date-fns"
import { FlagIcon } from "lucide-react"
import { InferSelectModel, actionsTable } from "@squib/db"

export type FlaggedActionInfo = InferSelectModel<typeof actionsTable> & {
  flaggedByUser?: {
    id: string
    fullName: string
    email: string
  } | null
}

export default function FlaggedBanner({ action }: { action: FlaggedActionInfo }) {
  const flaggedAt =
    action.flaggedAt instanceof Date
      ? action.flaggedAt
      : action.flaggedAt
        ? new Date(action.flaggedAt)
        : null
  const flaggedByName = action.flaggedByUser?.fullName || "Team member"

  return (
    <div className="border border-amber-300/60 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10 flex flex-col gap-2 rounded-md p-3 text-amber-900 dark:text-amber-100">
      <div className="flex items-center gap-2">
        <FlagIcon className="size-4" />
        <p className="text-sm font-medium">Flagged for review</p>
      </div>
      <p className="text-sm text-amber-900/80 dark:text-amber-100/90">
        {action.flagReason?.trim() || "Flagged without additional context."}
      </p>
      <p className="text-xs text-amber-900/70 dark:text-amber-200/70">
        Flagged by {flaggedByName}
        {flaggedAt ? ` on ${format(flaggedAt, "PPpp")}` : ""}.
      </p>
    </div>
  )
}

