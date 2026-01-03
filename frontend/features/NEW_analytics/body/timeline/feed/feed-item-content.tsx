import { EditableText } from "@/components/custom/editable-text"
import HoverArrow from "@/components/custom/hover-arrow"
import { LinkedInAuthorAvatar } from "@/components/linkedin/linkedin-author-avatar"
import { LinkedInCredentialsAvatar } from "@/components/linkedin/linkedin-credentials-avatar"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { processTextContent } from "@/utils/text"
import { toast } from "@/utils/toast"
import {
  actionsTable,
  InferSelectModel,
  LinkedInAction,
  LinkedInCredentials,
  Tweet,
  TwitterCredentials,
} from "@squib/db"
import {
  ExternalLinkIcon,
  HeartIcon,
  MessagesSquareIcon,
  RepeatIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import { useState } from "react"
import EnhancedMediaUploadButton from "./enhanced-media-upload-button"
import ImagePreviewGrid from "./image-preview-grid"

const formatNumber = (number: number) => {
  if (number >= 1000000) {
    return (number / 1000000).toFixed(1) + "M"
  }
  if (number >= 1000) {
    return (number / 1000).toFixed(1) + "K"
  }
  return number.toLocaleString()
}

const getContentText = (content: any): string =>
  typeof content === "string" ? content : content?.text || ""

export default function FeedItemContent({
  action,
}: {
  action: InferSelectModel<typeof actionsTable>
}) {
  const { agentData } = useAgentAnalytics()

  // for now we type this for only twitter, will change when we add linkedin
  if (action.data.client === "linkedin") {
    // Handle LinkedIn likes separately since they don't have content
    if (action.data.type === "like") {
      const likedPost = action.data.post
      return (
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <div className="flex items-center gap-2">
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              <HeartIcon className="size-4" />
            </div>
            <span className="text-muted-foreground">Liked a post</span>
          </div>

          {/* Display the original LinkedIn post */}
          {likedPost && (
            <div className="border-muted border-l-2 pl-3">
              <div className="mb-2 flex items-center gap-2">
                <LinkedInAuthorAvatar
                  authorId={likedPost.authorId}
                  authorName={likedPost.authorName}
                  authorUrl={likedPost.authorUrl}
                  size="sm"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{likedPost.authorName}</span>
                  <span className="text-muted-foreground text-xs">{likedPost.authorTitle}</span>
                </div>
              </div>
              <div className="text-foreground text-sm whitespace-pre-wrap">{likedPost.content}</div>
              <div className="text-muted-foreground mt-1 flex items-center justify-between text-xs">
                <span>{new Date(likedPost.postedAt).toLocaleDateString()}</span>
                {action.data.url && (
                  <a
                    href={action.data.url}
                    target="_blank"
                    className="hover:text-foreground group/arrow inline-flex items-center gap-1"
                  >
                    View on LinkedIn
                    <HoverArrow overrideGroupName />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Display reasoning */}
          {action.data.reasoning && (
            <div className="text-muted-foreground bg-muted/30 rounded p-2 text-xs">
              <strong>AI Reasoning:</strong> {action.data.reasoning}
            </div>
          )}
        </div>
      )
    }

    // Handle LinkedIn replies
    if (action.data.type === "reply") {
      const originalPost = action.data.post
      return (
        <div className="flex flex-col gap-2">
          {/* Display the original LinkedIn post being replied to */}
          {originalPost && (
            <div className="bg-background-secondary rounded-md border p-3">
              <div className="mb-2 flex items-center gap-2">
                <LinkedInAuthorAvatar
                  authorId={originalPost.authorId}
                  authorName={originalPost.authorName}
                  authorUrl={originalPost.authorUrl}
                  size="sm"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{originalPost.authorName}</span>
                  <span className="text-muted-foreground text-xs">{originalPost.authorTitle}</span>
                </div>
              </div>
              <div className="text-foreground text-sm whitespace-pre-wrap">
                {originalPost.content}
              </div>
              <div className="text-muted-foreground mt-1 flex items-center justify-between text-xs">
                <span>{new Date(originalPost.postedAt).toLocaleDateString()}</span>
                {originalPost.postId && (
                  <a
                    href={`https://www.linkedin.com/feed/update/urn:li:activity:${originalPost.postId}`}
                    target="_blank"
                    className="hover:text-foreground group/arrow inline-flex items-center gap-1"
                  >
                    View on LinkedIn
                    <HoverArrow overrideGroupName />
                  </a>
                )}
              </div>
            </div>
          )}

          <span className="text-muted-foreground text-xs">And replied with</span>

          {/* Display the reply content */}
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            {agentData.credentials?.data &&
            (agentData.credentials.data as LinkedInCredentials)?.name ? (
              <LinkedInCredentialsAvatar
                credentials={agentData.credentials.data as LinkedInCredentials}
                credentialsId={agentData.credentialsId || undefined}
                size="md"
                showName={true}
                nameClassName="text-sm"
              />
            ) : null}

            <div className="text-sm whitespace-pre-wrap">{action.data.content}</div>

            {/* Display reasoning */}
            {action.data.reasoning && (
              <div className="text-muted-foreground bg-muted/30 rounded p-2 text-xs">
                <strong>AI Reasoning:</strong> {action.data.reasoning}
              </div>
            )}

            {action.data.url && (
              <div className="text-muted-foreground flex justify-end text-xs">
                <a
                  href={action.data.url}
                  target="_blank"
                  className="hover:text-foreground group/arrow inline-flex items-center gap-1"
                >
                  View on LinkedIn
                  <HoverArrow overrideGroupName />
                </a>
              </div>
            )}
          </div>
        </div>
      )
    }

    // Handle LinkedIn reposts
    if (action.data.type === "repost") {
      const repostedPost = action.data.post
      return (
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <div className="flex items-center gap-2">
            <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              <RepeatIcon className="size-4" />
            </div>
            <span className="text-muted-foreground">Reposted</span>
          </div>

          {/* Display the original LinkedIn post */}
          {repostedPost && (
            <div className="border-muted border-l-2 pl-3">
              <div className="mb-2 flex items-center gap-2">
                <LinkedInAuthorAvatar
                  authorId={repostedPost.authorId}
                  authorName={repostedPost.authorName}
                  authorUrl={repostedPost.authorUrl}
                  size="sm"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{repostedPost.authorName}</span>
                  <span className="text-muted-foreground text-xs">{repostedPost.authorTitle}</span>
                </div>
              </div>
              <div className="text-foreground text-sm whitespace-pre-wrap">
                {repostedPost.content}
              </div>
              <div className="text-muted-foreground mt-1 flex items-center justify-between text-xs">
                <span>{new Date(repostedPost.postedAt).toLocaleDateString()}</span>
                {action.data.url && (
                  <a
                    href={action.data.url}
                    target="_blank"
                    className="hover:text-foreground group/arrow inline-flex items-center gap-1"
                  >
                    View on LinkedIn
                    <HoverArrow overrideGroupName />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Display commentary if provided */}
          {action.data.commentary && (
            <div className="border-primary border-l-2 pl-3">
              <div className="text-foreground text-sm whitespace-pre-wrap">
                {action.data.commentary}
              </div>
            </div>
          )}

          {/* Display reasoning */}
          {action.data.reasoning && (
            <div className="text-muted-foreground bg-muted/30 rounded p-2 text-xs">
              <strong>AI Reasoning:</strong> {action.data.reasoning}
            </div>
          )}
        </div>
      )
    }

    // Handle LinkedIn posts
    const [uploadedImages, setUploadedImages] = useState<File[]>([])

    const handleUpload = async () => {
      if (uploadedImages.length > 0) {
        try {
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          toast({
            title: "Error",
            description: err.message || "Failed to upload images",
            variant: "destructive",
          })
          throw err
        }
      }
    }

    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        {(agentData.credentials?.data as LinkedInCredentials)?.name ? (
          <div className="flex w-fit items-center gap-2 text-sm">
            <div className="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
              {(agentData.credentials?.data as LinkedInCredentials).picture ? (
                <img
                  src={(agentData.credentials?.data as LinkedInCredentials).picture}
                  className="h-8 w-8 rounded-full object-cover"
                  alt={(agentData.credentials?.data as LinkedInCredentials).name}
                />
              ) : (
                (agentData.credentials?.data as LinkedInCredentials).name.charAt(0)
              )}
            </div>
            <span className="text-muted-foreground">
              {(agentData.credentials?.data as LinkedInCredentials).name}
            </span>
          </div>
        ) : null}
        {"type" in action.data && action.data.type === "post" && (
          <EditableText
            value={getContentText((action.data as any).content)}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                "post", // LinkedIn posts are always type "post"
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
            disabled={action.status === "approved" || action.status === "flagged"}
          />
        )}
        <ImagePreviewGrid
          images={action.status === "approved" || action.status === "flagged" ? [] : uploadedImages}
          imageUrls={
            action.status === "approved" || action.status === "flagged"
              ? (action.data as any).imageData || []
              : []
          }
          onRemoveImage={(index) => {
            setUploadedImages((prev) => prev.filter((_, i) => i !== index))
          }}
          editable={action.status !== "approved"}
        />
        <div className="flex items-center justify-between">
          <EnhancedMediaUploadButton
            media={uploadedImages}
            onMediaChange={(newImages: File[]) => {
              setUploadedImages(newImages)
            }}
            onUpload={handleUpload}
            disabled={action.status === "approved" || action.status === "flagged"}
          />
          {(action.data as LinkedInAction).posted?.url || (action.data as LinkedInAction).url ? (
            <a
              href={
                (action.data as LinkedInAction).posted?.url || (action.data as LinkedInAction).url
              }
              target="_blank"
              className="text-muted-foreground hover:text-foreground group/arrow ml-auto inline-flex items-center gap-1 text-xs"
            >
              View on LinkedIn
              <HoverArrow overrideGroupName />
            </a>
          ) : undefined}
        </div>
      </div>
    )
  }

  if (action.data.type === "post") {
    const [uploadedImages, setUploadedImages] = useState<File[]>([])

    const handleUpload = async () => {
      if (uploadedImages.length > 0) {
        try {
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          toast({
            title: "Error",
            description: err.message || "Failed to upload images",
            variant: "destructive",
          })
          throw err
        }
      }
    }

    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold">
            {(agentData.credentials?.data as any).profileImageUrl ? (
              <img
                src={(agentData.credentials?.data as any).profileImageUrl}
                alt={`@${(agentData.credentials?.data as TwitterCredentials).username}`}
                className="h-8 w-8 rounded-full object-cover"
                onError={(e) => {
                  const target = e.currentTarget as HTMLImageElement
                  target.style.display = "none"
                  const fallback = target.nextElementSibling as HTMLElement
                  fallback.style.display = "flex"
                }}
              />
            ) : null}
            <div
              className="hidden h-8 w-8 items-center justify-center"
              style={{
                display: (agentData.credentials?.data as any).profileImageUrl ? "none" : "flex",
              }}
            >
              {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
                <UserIcon className="size-4" />
              )}
            </div>
          </div>
          <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
            {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
            <HoverArrow overrideGroupName />
          </span>
        </a>
        <EditableText
          value={getContentText(action.data.content)}
          onSave={async (newValue) => {
            const { data, error } = await updateActionContent(action.id, newValue, "post")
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
          disabled={action.status === "approved" || action.status === "flagged"}
        />
        <ImagePreviewGrid
          images={action.status === "approved" || action.status === "flagged" ? [] : uploadedImages}
          imageUrls={
            action.status === "approved" || action.status === "flagged"
              ? (action.data as any).imageData || []
              : []
          }
          onRemoveImage={(index) => {
            setUploadedImages((prev) => prev.filter((_, i) => i !== index))
          }}
          editable={action.status !== "approved"}
        />
        <div className="flex items-center justify-between">
          <EnhancedMediaUploadButton
            media={uploadedImages}
            onMediaChange={(newImages: File[]) => {
              setUploadedImages(newImages)
            }}
            onUpload={handleUpload}
            disabled={action.status === "approved" || action.status === "flagged"}
          />
          {action.data.client === "twitter" &&
          "posted" in action.data &&
          action.data.posted?.tweetId ? (
            <a
              href={
                action.data.posted.url ||
                `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted.tweetId}`
              }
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

  if (action.data.type === "repost" || action.data.type === "like") {
    const tweetData =
      action.data.type === "repost" ? action.data.repostedTweet : action.data.likedTweet

    // If tweetData is undefined, render a fallback message
    if (!tweetData) {
      return (
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <p className="text-muted-foreground text-sm">
            {action.data.type === "repost"
              ? "⚠️ The original post is no longer available. It may have been deleted or made private."
              : "⚠️ The original post is no longer available. It may have been deleted or made private."}
          </p>
          <p className="text-muted-foreground text-xs">
            This {action.data.type === "repost" ? "repost" : "like"} action cannot be completed.
          </p>
        </div>
      )
    }

    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${tweetData.username || "unknown"}`}
          target="_blank"
          className="group/arrow flex w-fit items-center gap-2 text-sm"
        >
          {tweetData.userAvatar ? (
            <img
              src={tweetData.userAvatar}
              className="bg-muted h-8 w-8 rounded-full object-cover"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement
                target.style.display = "none"
                const fallback = target.nextElementSibling as HTMLElement
                if (fallback) fallback.style.display = "flex"
              }}
            />
          ) : null}
          <div
            className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold"
            style={{ display: tweetData.userAvatar ? "none" : "flex" }}
          >
            {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
          </div>
          <div className="flex flex-col">
            <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
              {`@${tweetData.username || "unknown"}`}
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
          <p className="w-full text-sm break-words whitespace-pre-wrap">
            {processTextContent(tweetData.text)}
          </p>
          <div className="flex items-center gap-2">
            {tweetData.photos.slice(0, 4).map((photo: Tweet["photos"][0]) => (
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
                  className="z-0 h-24 w-24 rounded-md object-contain object-center"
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
            href={`https://x.com/${tweetData.username || "unknown"}/status/${tweetData.id}`}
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
    const [uploadedImages, setUploadedImages] = useState<File[]>([])

    const handleUpload = async () => {
      if (uploadedImages.length > 0) {
        try {
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          toast({
            title: "Error",
            description: err.message || "Failed to upload images",
            variant: "destructive",
          })
          throw err
        }
      }
    }
    const tweetData =
      action.data.type === "quote" ? action.data.quotedTweet : action.data.replyingTo

    // If tweetData is undefined, render a fallback message
    if (!tweetData) {
      return (
        <div className="flex flex-col gap-2">
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            <p className="text-muted-foreground text-sm">
              ⚠️ The original post is no longer available. It may have been deleted or made private.
            </p>
            <p className="text-muted-foreground text-xs">
              This {action.data.type === "quote" ? "quote" : "reply"} action cannot be completed.
            </p>
          </div>
        </div>
      )
    }

    return (
      <div className="flex flex-col gap-2">
        {/* Thread-like visual indicator */}
        <div className="relative">
          {/* Vertical connecting line */}
          <div
            className={`absolute top-0 bottom-0 left-4 w-0.5 ${
              action.data.type === "reply"
                ? "bg-blue-200 dark:bg-blue-800"
                : "bg-purple-200 dark:bg-purple-800"
            }`}
            style={{ top: "50%", height: "calc(100% + 1rem)" }}
          />

          {/* Parent tweet card with thread styling */}
          <div
            className={`bg-background-secondary flex flex-col gap-4 rounded-md border p-3 ${
              action.data.type === "reply"
                ? "border-l-4 border-l-blue-300 dark:border-l-blue-700"
                : "border-l-4 border-l-purple-300 dark:border-l-purple-700"
            }`}
          >
            <a
              href={`https://x.com/${tweetData.username || "unknown"}`}
              target="_blank"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              {tweetData.userAvatar ? (
                <img
                  src={tweetData.userAvatar}
                  className="bg-muted h-8 w-8 rounded-full object-cover"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement
                    target.style.display = "none"
                    const fallback = target.nextElementSibling as HTMLElement
                    if (fallback) fallback.style.display = "flex"
                  }}
                />
              ) : null}
              <div
                className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold"
                style={{ display: tweetData.userAvatar ? "none" : "flex" }}
              >
                {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                  {`@${tweetData.username || "unknown"}`}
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
              <p className="w-full text-sm break-words whitespace-pre-wrap">
                {processTextContent(tweetData.text)}
              </p>
              <div className="flex items-center gap-2">
                {tweetData.photos.slice(0, 4).map((photo: Tweet["photos"][0]) => (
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
                      className="z-0 h-24 w-24 rounded-md object-contain object-center"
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
                href={`https://x.com/${tweetData.username || "unknown"}/status/${tweetData.id}`}
                target="_blank"
                className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
              >
                View on X
                <HoverArrow overrideGroupName />
              </a>
            </div>
          </div>
        </div>

        {/* Thread connector label with icon */}
        <div className="flex items-center gap-2 pl-4">
          <div
            className={`h-8 w-0.5 ${
              action.data.type === "reply"
                ? "bg-blue-200 dark:bg-blue-800"
                : "bg-purple-200 dark:bg-purple-800"
            }`}
          />
          <span
            className={`text-xs font-medium ${
              action.data.type === "reply"
                ? "text-blue-600 dark:text-blue-400"
                : "text-purple-600 dark:text-purple-400"
            }`}
          >
            {action.data.type === "quote" ? "↳ And said" : "↳ And replied with"}
          </span>
        </div>

        {/* Your response card with thread styling */}
        <div
          className={`bg-background-secondary flex flex-col gap-4 rounded-md border p-3 ${
            action.data.type === "reply"
              ? "border-l-4 border-l-blue-300 dark:border-l-blue-700"
              : "border-l-4 border-l-purple-300 dark:border-l-purple-700"
          }`}
        >
          {agentData.credentials && (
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
          )}
          <EditableText
            value={getContentText(action.data.content)}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                action.data.type as "reply" | "quote",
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
            disabled={action.status === "approved" || action.status === "flagged"}
          />
          <ImagePreviewGrid
            images={
              action.status === "approved" || action.status === "flagged" ? [] : uploadedImages
            }
            imageUrls={
              action.status === "approved" || action.status === "flagged"
                ? (action.data as any).imageData || []
                : []
            }
            onRemoveImage={(index) => {
              setUploadedImages((prev) => prev.filter((_, i) => i !== index))
            }}
            editable={action.status !== "approved"}
          />
          <div className="flex items-center justify-between">
            <EnhancedMediaUploadButton
              media={uploadedImages}
              onMediaChange={(newImages: File[]) => {
                setUploadedImages(newImages)
              }}
              onUpload={handleUpload}
              disabled={action.status === "approved" || action.status === "flagged"}
            />
            {action.data.client === "twitter" &&
            "posted" in action.data &&
            action.data.posted?.tweetId ? (
              <a
                href={
                  action.data.posted.url ||
                  `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted.tweetId}`
                }
                target="_blank"
                className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
              >
                View on X
                <HoverArrow overrideGroupName />
              </a>
            ) : undefined}
          </div>
        </div>
      </div>
    )
  }

  return null
}
