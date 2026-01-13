import { actionsTable } from "@squib/db"

type ActionRow = typeof actionsTable.$inferSelect

export function formatActionForSMS(action: ActionRow, agentName: string): string {
  const actionType = action.type.toUpperCase()
  const content = extractContentPreview(action)

  const message = `
🤖 Squib - Action Approval

Agent: ${agentName}
Action: ${actionType}

${content}

Reply with:
Y - Approve
N <reason> - Reject
R - Regenerate
`.trim()

  if (message.length > 500) {
    return message.substring(0, 497) + "..."
  }

  return message
}

function extractContentPreview(action: ActionRow): string {
  const data = action.data as any

  switch (action.type) {
    case "post":
      return truncateContent(
        data.content?.text ||
          data.content ||
          data.variations?.[0]?.text ||
          data.variations?.[0]?.content ||
          "No content",
        150,
      )

    case "reply":
      return truncateContent(
        data.content?.text ||
          data.content ||
          data.variations?.[0]?.text ||
          data.variations?.[0]?.content ||
          "No content",
        150,
      )

    case "quote":
      return truncateContent(
        data.content ||
          data.variations?.[0]?.content ||
          data.content?.text ||
          data.variations?.[0]?.text ||
          "No content",
        150,
      )

    case "dm":
      return truncateContent(data.message || data.variations?.[0]?.text || "No content", 150)

    case "comment":
      return truncateContent(
        data.content?.text ||
          data.content ||
          data.variations?.[0]?.text ||
          data.variations?.[0]?.content ||
          "No content",
        150,
      )

    case "like":
      // Twitter like shows the liked tweet
      const likedText = data.likedTweet?.text || data.targetPost?.title || data.targetPost?.content
      return likedText ? truncateContent(`Liking: ${likedText}`, 150) : "Like action"

    case "repost":
      // Twitter repost shows the reposted tweet
      const repostText =
        data.repostedTweet?.text || data.targetPost?.title || data.targetPost?.content
      return repostText ? truncateContent(`Reposting: ${repostText}`, 150) : "Repost action"

    case "upvote":
      // Reddit upvote shows the target post
      const upvoteText = data.targetPost?.title || data.targetPost?.content
      return upvoteText ? truncateContent(`Upvoting: ${upvoteText}`, 150) : "Upvote action"

    case "downvote":
      // Reddit downvote shows the target post
      const downvoteText = data.targetPost?.title || data.targetPost?.content
      return downvoteText ? truncateContent(`Downvoting: ${downvoteText}`, 150) : "Downvote action"

    default:
      return `${action.type} action`
  }
}

function truncateContent(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text
  }
  return text.substring(0, maxLength - 3) + "..."
}

export function formatApprovalConfirmation(actionType: string): string {
  return `Action approved! Your ${actionType} has been approved.`
}

export function formatRejectionConfirmation(actionType: string): string {
  return `Action rejected. Your ${actionType} will not be posted.`
}

export function formatRegenerationMessage(action: ActionRow, agentName: string): string {
  return formatActionForSMS(action, agentName) + "\n\n🔄 Regenerated"
}

export function formatLinkMessage(actionId: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001"
  const link = `${baseUrl}/action/${actionId}`

  return `🔗 View full action:\n${link}`
}

export function formatRejectionReasonPrompt(): string {
  return `Please provide a reason for rejection. Reply with:\nN <your reason>`
}
