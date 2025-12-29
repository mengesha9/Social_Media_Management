import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  actionsTable,
  InferSelectModel,
  LinkedInActionData,
  LinkedInPostData,
  LinkedInReplyData,
  PostVariation,
} from "@squib/db"
import { HeartIcon, MessageSquarePlusIcon, MessagesSquareIcon, RepeatIcon } from "lucide-react"
import FeedItemContent from "./feed-item-content"
import FeedItemContentWithVariationsLinkedIn from "./feed-item-content-with-variations-linkedin"
import FeedItemFooter from "./feed-item-footer"
import { FeedItemHeader, FeedItemRejected, FeedItemScheduled } from "./feed-item-parts"

const getContentText = (content: any): string =>
  typeof content === "string" ? content : content?.text || ""

const getApprovedContent = (
  action: InferSelectModel<typeof actionsTable> & { data: LinkedInActionData },
): string => {
  // Only posts and replies have content that can have variations
  if (action.data.type !== "post" && action.data.type !== "reply") {
    return ""
  }

  const actionData = action.data as LinkedInPostData | LinkedInReplyData

  // For replies, the content is stored directly as a string in data.content
  // For posts, the content is in data.content as an object with type and text
  let originalContent: string
  if (action.data.type === "reply") {
    // LinkedIn reply content is stored as a simple string
    originalContent =
      typeof actionData.content === "string"
        ? actionData.content
        : getContentText(actionData.content)
  } else {
    // Post content
    originalContent = getContentText(actionData.content)
  }

  // If action is approved and has a selected variation, use that variation's content
  const selectedIndex = (actionData as any).selectedIndex ?? 0
  if (
    action.status === "approved" &&
    actionData.variations &&
    actionData.variations[selectedIndex]
  ) {
    const variation = actionData.variations[selectedIndex] as PostVariation
    if (variation && variation.content) {
      return variation.content
    }
  }

  return originalContent
}

export default function FeedItemLinkedin({
  action,
  isFocused = false,
  registerRef,
  isApproveModalOpen = false,
  setIsApproveModalOpen,
  isRejecting = false,
  setIsRejecting,
}: {
  action: InferSelectModel<typeof actionsTable> & {
    data: LinkedInActionData
  }
  isFocused?: boolean
  registerRef?: (actionId: string, element: HTMLDivElement | null) => void
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}) {
  const { agentData } = useAgentAnalytics()

  // Add comprehensive null/type checks for action.data
  if (!action.data || typeof action.data !== "object") {
    console.error("[FeedItemLinkedin] Invalid action data:", {
      actionId: action.id,
      client: action.client,
      type: action.type,
      status: action.status,
      data: action.data,
      dataType: typeof action.data,
    })
    return null
  }

  // Ensure action.data has required LinkedIn structure
  const actionData = action.data as LinkedInActionData

  // Fallback for corrupted data - try to reconstruct minimal required structure
  if (!actionData.type) {
    console.error("[FeedItemLinkedin] Missing type in action data, attempting recovery:", {
      actionId: action.id,
      actionType: action.type,
      actionData: actionData,
      dataKeys: Object.keys(actionData || {}),
    })
    // Create a minimal fallback structure based on action.type
    const fallbackData: LinkedInActionData & { client: "linkedin" } = {
      ...(actionData && typeof actionData === "object" ? actionData : {}),
      client: "linkedin",
      type: action.type as any,
      ...(action.type === "post"
        ? {
            content: {
              type: "text",
              text:
                typeof actionData === "string"
                  ? actionData
                  : (actionData as any)?.content?.text ||
                    (actionData as any)?.text ||
                    "[Content unavailable]",
            },
            selectedIndex: 0,
            variations: [],
          }
        : action.type === "reply"
          ? {
              content:
                typeof actionData === "string"
                  ? actionData
                  : (actionData as any)?.content || "[Reply content unavailable]",
              selectedIndex: 0,
              variations: [],
              postId: "unknown",
              post: {
                id: "unknown",
                content: "[Original post unavailable]",
                authorId: "unknown",
                authorName: "Unknown Author",
                authorTitle: "Unknown Title",
                postedAt: new Date(),
              },
              reasoning: "Data recovery fallback",
            }
          : action.type === "like"
            ? {
                postId: "unknown",
                post: {
                  id: "unknown",
                  content: "[Liked post unavailable]",
                  authorId: "unknown",
                  authorName: "Unknown Author",
                  authorTitle: "Unknown Title",
                  postedAt: new Date(),
                },
                reasoning: "Data recovery fallback",
              }
            : action.type === "repost"
              ? {
                  postId: "unknown",
                  post: {
                    id: "unknown",
                    content: "[Reposted content unavailable]",
                    authorId: "unknown",
                    authorName: "Unknown Author",
                    authorTitle: "Unknown Title",
                    postedAt: new Date(),
                  },
                  reasoning: "Data recovery fallback",
                }
              : {
                  content: { type: "text", text: "[Content unavailable]" },
                  selectedIndex: 0,
                  variations: [],
                }),
    }

    // Use the fallback data instead
    const recoveredData = fallbackData

    return (
      <div
        ref={(el) => registerRef?.(action.id, el)}
        tabIndex={-1}
        className={`hover:bg-accent/50 group flex flex-col gap-3 p-4 transition-all outline-none ${
          isFocused ? "ring-primary/50 bg-accent/30 ring-2" : ""
        }`}
      >
        <div className="flex gap-2">
          <div className="flex h-full flex-col items-center gap-2 pb-4">
            <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
              {recoveredData.type === "post" && <MessageSquarePlusIcon className="size-5" />}
              {recoveredData.type === "reply" && <MessagesSquareIcon className="size-5" />}
              {recoveredData.type === "like" && <HeartIcon className="size-5" />}
              {recoveredData.type === "repost" && <RepeatIcon className="size-5" />}
            </div>
            <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
          </div>
          <div className="flex min-w-0 flex-grow flex-col gap-2">
            <div className="rounded border border-yellow-200 bg-yellow-50 p-2 dark:border-yellow-800 dark:bg-yellow-900/20">
              <p className="text-xs text-yellow-800 dark:text-yellow-200">
                ⚠️ This LinkedIn action has incomplete data. Some features may be limited.
              </p>
            </div>
            <FeedItemHeader agentName={agentData.name} action={action} />
            <FeedItemContent action={{ ...action, data: recoveredData }} />
            {(action.status === "pending" || action.status === "flagged") && (
              <FeedItemFooter
                action={action}
                isApproveModalOpen={isApproveModalOpen}
                setIsApproveModalOpen={setIsApproveModalOpen}
                isRejecting={isRejecting}
                setIsRejecting={setIsRejecting}
              />
            )}
            {action.status === "rejected" && (
              <FeedItemRejected rejectionReason={action.rejectionReason} />
            )}
            {action.status === "scheduled" && <FeedItemScheduled action={action} />}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={(el) => registerRef?.(action.id, el)}
      tabIndex={-1}
      className={`hover:bg-accent/50 group flex flex-col gap-3 p-4 transition-all outline-none ${
        isFocused ? "ring-primary/50 bg-accent/30 ring-2" : ""
      }`}
    >
      <div className="flex gap-2">
        <div className="flex h-full flex-col items-center gap-2 pb-4">
          <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
            {actionData.type === "post" && <MessageSquarePlusIcon className="size-5" />}
            {actionData.type === "reply" && <MessagesSquareIcon className="size-5" />}
            {actionData.type === "like" && <HeartIcon className="size-5" />}
            {actionData.type === "repost" && <RepeatIcon className="size-5" />}
          </div>
          <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
        </div>
        <div className="flex min-w-0 flex-grow flex-col gap-2">
          {actionData.type === "post" || actionData.type === "reply" ? (
            <>
              <FeedItemContentWithVariationsLinkedIn
                agentName={agentData.name}
                action={action}
                content={getApprovedContent(action)}
              />
              {(action.status === "pending" || action.status === "flagged") && (
                <FeedItemFooter
                  action={action}
                  isApproveModalOpen={isApproveModalOpen}
                  setIsApproveModalOpen={setIsApproveModalOpen}
                  isRejecting={isRejecting}
                  setIsRejecting={setIsRejecting}
                />
              )}
              {action.status === "rejected" && (
                <FeedItemRejected rejectionReason={action.rejectionReason} />
              )}
              {action.status === "scheduled" && <FeedItemScheduled action={action} />}
            </>
          ) : (
            <>
              <FeedItemHeader agentName={agentData.name} action={action} />
              <FeedItemContent action={action} />
              {(action.status === "pending" || action.status === "flagged") && (
                <FeedItemFooter
                  action={action}
                  isApproveModalOpen={isApproveModalOpen}
                  setIsApproveModalOpen={setIsApproveModalOpen}
                  isRejecting={isRejecting}
                  setIsRejecting={setIsRejecting}
                />
              )}
              {action.status === "rejected" && (
                <FeedItemRejected rejectionReason={action.rejectionReason} />
              )}
              {action.status === "scheduled" && <FeedItemScheduled action={action} />}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
