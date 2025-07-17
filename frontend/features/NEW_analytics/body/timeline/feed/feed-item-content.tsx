import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { actionsTable, InferSelectModel, LinkedInCredentials, TwitterCredentials } from "@squib/db"
import {
  ExternalLinkIcon,
  HeartIcon,
  MessagesSquareIcon,
  RepeatIcon,
  UserIcon,
  UsersIcon,
  ChevronDownIcon,
} from "lucide-react"
import React, { useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { EditableText } from "@/components/custom/editable-text"
import { toast } from "@/utils/toast"
import { updateActionContent } from "@/mutations/agent/updateActionContent"

const formatNumber = (number: number) => {
  if (number >= 1000000) {
    return (number / 1000000).toFixed(1) + "M"
  }
  if (number >= 1000) {
    return (number / 1000).toFixed(1) + "K"
  }
  return number.toLocaleString()
}

export function PostWithVariations({ 
  content, 
  variations, 
  originalVersion,
  renderDropdown,
  action,
  onSave
}: { 
  content: string
  variations?: any[]
  originalVersion?: any
  renderDropdown?: (dropdown: React.ReactNode) => void
  action?: InferSelectModel<typeof actionsTable>
  onSave?: (newValue: string) => Promise<void>
}) {
  const [selectedVariation, setSelectedVariation] = useState<number>(-1) // -1 means original
  
  const displayContent = selectedVariation === -1 
    ? content 
    : variations?.[selectedVariation]?.post || content
    
  const hasVariations = variations && variations.length > 0

  const dropdown = hasVariations ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs font-normal">
          <span className="text-muted-foreground">Variation:</span>
          <span className="ml-1 font-medium">
            {selectedVariation === -1 ? "Original" : `Option ${selectedVariation + 2}`}
          </span>
          <ChevronDownIcon className="ml-1 h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 antialiased">
        <DropdownMenuLabel className="font-medium">Post Variations</DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <DropdownMenuItem 
          onClick={() => setSelectedVariation(-1)}
          className="flex cursor-pointer flex-col items-start gap-1 py-3"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">Original</span>
            {originalVersion?.style && (
              <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                {originalVersion.style}
              </span>
            )}
          </div>
          {originalVersion?.objectives && (
            <span className="text-xs text-muted-foreground">
              {originalVersion.objectives[0]}
            </span>
          )}
        </DropdownMenuItem>
        
        {variations.map((variation, index) => (
          <DropdownMenuItem 
            key={index}
            onClick={() => setSelectedVariation(index)}
            className="flex cursor-pointer flex-col items-start gap-1 py-3"
          >
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">Option {index + 2}</span>
              {variation.lengthType && (
                <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                  {variation.lengthType}
                </span>
              )}
              {variation.style && (
                <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                  {variation.style}
                </span>
              )}
            </div>
            {variation.objectives && variation.objectives[0] && (
              <span className="text-xs text-muted-foreground">
                {variation.objectives[0]}
              </span>
            )}
            <span className="text-xs text-muted-foreground/70">
              {variation.post.length} characters
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null

  // If renderDropdown is provided, use it to render the dropdown elsewhere
  React.useEffect(() => {
    if (renderDropdown && dropdown) {
      renderDropdown(dropdown)
    }
  }, [dropdown, renderDropdown, selectedVariation])

  return (
    <div className="flex flex-col gap-2">
      {!renderDropdown && dropdown && (
        <div className="flex justify-end">{dropdown}</div>
      )}
      {onSave ? (
        <EditableText
          value={displayContent}
          onSave={onSave}
          className="w-full text-sm break-words whitespace-pre-wrap"
          disabled={action?.status === "approved"}
        />
      ) : (
        <p className="w-full text-sm break-words whitespace-pre-wrap">{displayContent}</p>
      )}
    </div>
  )
}

export default function FeedItemContent({
  action,
  excludePostContent = false
}: {
  action: InferSelectModel<typeof actionsTable>
  excludePostContent?: boolean
}) {
  const { agentData } = useAgentAnalytics()

  // for now we type this for only twitter, will change when we add linkedin
  if (action.data.client === "linkedin") {
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <div className="flex items-center gap-2">
          <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
            {(agentData.credentials?.data as LinkedInCredentials).picture ? (
              <img
                src={(agentData.credentials?.data as LinkedInCredentials).picture}
                className="bg-muted h-8 w-8 rounded-full object-cover object-center"
              />
            ) : (
              <UserIcon className="size-4" />
            )}
          </div>
          <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
            {agentData.name}
          </span>
        </div>
        <EditableText
          value={action.data.content}
          onSave={async (newValue) => {
            const { data, error } = await updateActionContent(
              action.id,
              newValue,
              "post" // LinkedIn posts are always type "post"
            )
            if (error || !data) {
              toast({
                title: "Error",
                description: error || "Failed to update content",
                variant: "destructive",
              })
              throw new Error(error || "Failed to update content")
            }
            toast({
              title: "Content updated",
              description: "The post content has been updated successfully.",
            })
          }}
          className="w-full text-sm break-words whitespace-pre-wrap"
          disabled={action.status === "approved"}
        />
        {action.data.url ? (
          <a
            href={action.data.url}
            target="_blank"
            className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
          >
            View on LinkedIn
            <HoverArrow overrideGroupName />
          </a>
        ) : undefined}
      </div>
    )
  }

  if (action.data.type === "post") {
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
            {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
              <UserIcon className="size-4" />
            )}
          </div>
          <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
            {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
            <HoverArrow overrideGroupName />
          </span>
        </a>
        <EditableText
          value={action.data.content.text}
          onSave={async (newValue) => {
            const { data, error } = await updateActionContent(
              action.id,
              newValue,
              "post"
            )
            if (error || !data) {
              toast({
                title: "Error",
                description: error || "Failed to update content",
                variant: "destructive",
              })
              throw new Error(error || "Failed to update content")
            }
            toast({
              title: "Content updated",
              description: "The post content has been updated successfully.",
            })
          }}
          className="w-full text-sm break-words whitespace-pre-wrap"
          disabled={action.status === "approved"}
        />
        {action.data.posted?.tweetId ? (
          <a
            href={
              action.data.posted?.url ||
              `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted?.tweetId}`
            }
            target="_blank"
            className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
          >
            View on X
            <HoverArrow overrideGroupName />
          </a>
        ) : undefined}
      </div>
    )
  }

  if (action.data.type === "repost" || action.data.type === "like") {
    const tweetData =
      action.data.type === "repost" ? action.data.repostedTweet : action.data.likedTweet
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${tweetData.username}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          {tweetData.userAvatar ? (
            <img src={tweetData.userAvatar} className="bg-muted h-8 w-8 rounded-full" />
          ) : (
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
            </div>
          )}
          <div className="flex flex-col">
            <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
              {`@${tweetData.username}`}
              <HoverArrow overrideGroupName />
            </span>

            {tweetData.userFollowers !== undefined ? (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <UsersIcon className="size-3" />
                {formatNumber(tweetData.userFollowers)}
              </span>
            ) : undefined}
          </div>
        </a>
        <div className="flex flex-col gap-1">
          <p className="w-full text-sm break-words whitespace-pre-wrap">{tweetData.text}</p>
          <div className="flex items-center gap-2">
            {tweetData.photos.slice(0, 4).map((photo) => (
              <a
                key={photo.url}
                href={photo.url}
                target="_blank"
                className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
              >
                <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                  <ExternalLinkIcon className="text-background size-4" />
                </div>
                <img
                  src={photo.url}
                  className="z-0 h-24 w-24 rounded-md object-cover object-center"
                />
              </a>
            ))}
          </div>
        </div>
        <div className="text-muted-foreground flex items-center gap-4">
          {tweetData.replies !== undefined ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <MessagesSquareIcon className="size-3 text-blue-800 dark:text-blue-300" />
              {formatNumber(tweetData.replies)}
            </span>
          ) : undefined}
          {tweetData.retweets !== undefined ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
              {formatNumber(tweetData.retweets)}
            </span>
          ) : undefined}
          {tweetData.likes !== undefined ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
              {formatNumber(tweetData.likes)}
            </span>
          ) : undefined}
          <a
            href={`https://x.com/${tweetData.username}/status/${tweetData.id}`}
            target="_blank"
            className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
          >
            View on X
            <HoverArrow overrideGroupName />
          </a>
        </div>
      </div>
    )
  }

  if (action.data.type === "quote" || action.data.type === "reply") {
    const tweetData =
      action.data.type === "quote" ? action.data.quotedTweet : action.data.replyingTo
    return (
      <div className="flex flex-col gap-2">
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <a
            href={`https://x.com/${tweetData.username}`}
            target="_blank"
            className="group/arrow flex w-fit items-center gap-2 text-sm"
          >
            {tweetData.userAvatar ? (
              <img src={tweetData.userAvatar} className="bg-muted h-8 w-8 rounded-full" />
            ) : (
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
              </div>
            )}
            <div className="flex flex-col">
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${tweetData.username}`}
                <HoverArrow overrideGroupName />
              </span>

              {tweetData.userFollowers && (
                <span className="text-muted-foreground flex items-center gap-1 text-xs">
                  <UsersIcon className="size-3" />
                  {formatNumber(tweetData.userFollowers)}
                </span>
              )}
            </div>
          </a>
          <div className="flex flex-col gap-1">
            <p className="w-full text-sm break-words whitespace-pre-wrap">{tweetData.text}</p>
            <div className="flex items-center gap-2">
              {tweetData.photos.slice(0, 4).map((photo) => (
                <a
                  key={photo.url}
                  href={photo.url}
                  target="_blank"
                  className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
                >
                  <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                    <ExternalLinkIcon className="text-background size-4" />
                  </div>
                  <img
                    src={photo.url}
                    className="z-0 h-24 w-24 rounded-md object-cover object-center"
                  />
                </a>
              ))}
            </div>
          </div>
          <div className="text-muted-foreground flex items-center gap-4">
            {tweetData.replies !== undefined ? (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <MessagesSquareIcon className="size-3 text-blue-800 dark:text-blue-300" />
                {tweetData.replies}
              </span>
            ) : undefined}
            {tweetData.retweets !== undefined ? (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
                {formatNumber(tweetData.retweets)}
              </span>
            ) : undefined}
            {tweetData.likes !== undefined ? (
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
                {formatNumber(tweetData.likes)}
              </span>
            ) : undefined}
            <a
              href={`https://x.com/${tweetData.username}/status/${tweetData.id}`}
              target="_blank"
              className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
            >
              View on X
              <HoverArrow overrideGroupName />
            </a>
          </div>
        </div>
        <span className="text-muted-foreground text-xs">
          {action.data.type === "quote" ? "And said" : "And replied with"}
        </span>
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <a
            href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
            target="_blank"
            className="group/arrow flex w-fit items-center gap-2 text-sm"
          >
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
                <UserIcon className="size-4" />
              )}
            </div>
            <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
              {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
              <HoverArrow overrideGroupName />
            </span>
          </a>
          <EditableText
            value={action.data.content}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                action.data.type as "reply" | "quote"
              )
              if (error || !data) {
                toast({
                  title: "Error",
                  description: error || "Failed to update content",
                  variant: "destructive",
                })
                throw new Error(error || "Failed to update content")
              }
              toast({
                title: "Content updated",
                description: "The post content has been updated successfully.",
              })
            }}
            className="w-full text-sm break-words whitespace-pre-wrap"
            disabled={action.status === "approved"}
          />
          {action.data.posted?.tweetId ? (
            <a
              href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted?.tweetId}`}
              target="_blank"
              className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
            >
              View on X
              <HoverArrow overrideGroupName />
            </a>
          ) : undefined}
        </div>
      </div>
    )
  }

  return null
}
