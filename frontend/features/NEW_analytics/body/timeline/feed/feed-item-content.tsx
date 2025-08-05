import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  actionsTable,
  InferSelectModel,
  LinkedInCredentials,
  TwitterCredentials,
  Tweet,
} from "@squib/db"
import {
  ExternalLinkIcon,
  HeartIcon,
  MessagesSquareIcon,
  RepeatIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import React, { useState } from "react"
import { EditableText } from "@/components/custom/editable-text"
import { toast } from "@/utils/toast"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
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
  excludePostContent = false,
}: {
  action: InferSelectModel<typeof actionsTable>
  excludePostContent?: boolean
}) {
  const { agentData } = useAgentAnalytics()

  // for now we type this for only twitter, will change when we add linkedin
  if (action.data.client === "linkedin") {
    const [uploadedImages, setUploadedImages] = useState<File[]>([])
    const [uploadedImageUrls, setUploadedImageUrls] = useState<
      Array<{ id: string; signedUrl: string }>
    >([])

    const handleUpload = async () => {
      console.log("[Client] handleUpload called with", uploadedImages.length, "images")
      if (uploadedImages.length > 0) {
        try {
          console.log("[Client] Calling uploadUserMediaFiles with", uploadedImages.length, "files")
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            console.error("[Client] Upload error:", error)
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            console.log("[Client] Upload success:", data)
            setUploadedImageUrls(
              data.map((file: any) => ({ id: file.id, signedUrl: file.signedUrl || "" })),
            )
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          console.error("[Client] Upload error:", err)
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
          value={getContentText(action.data.content)}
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
          disabled={action.status === "approved"}
        />
        <ImagePreviewGrid
          images={action.status === "approved" ? [] : uploadedImages}
          imageUrls={action.status === "approved" ? (action.data as any).imageData || [] : []}
          onRemoveImage={(index) => {
            setUploadedImages((prev) => prev.filter((_, i) => i !== index))
            setUploadedImageUrls((prev) => prev.filter((_, i) => i !== index))
          }}
          editable={action.status !== "approved"}
        />
        <div className="flex items-center justify-between">
          <EnhancedMediaUploadButton
            media={uploadedImages}
            onMediaChange={(newImages: File[]) => {
              setUploadedImages(newImages)
              if (newImages.length === 0) {
                setUploadedImageUrls([])
              }
            }}
            onUpload={handleUpload}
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
      </div>
    )
  }

  if (action.data.type === "post") {
    const [uploadedImages, setUploadedImages] = useState<File[]>([])
    const [uploadedImageUrls, setUploadedImageUrls] = useState<
      Array<{ id: string; signedUrl: string }>
    >([])

    const handleUpload = async () => {
      console.log("[Client] handleUpload called with", uploadedImages.length, "images")
      if (uploadedImages.length > 0) {
        try {
          console.log("[Client] Calling uploadUserMediaFiles with", uploadedImages.length, "files")
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            console.error("[Client] Upload error:", error)
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            console.log("[Client] Upload success:", data)
            setUploadedImageUrls(
              data.map((file: any) => ({ id: file.id, signedUrl: file.signedUrl || "" })),
            )
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          console.error("[Client] Upload error:", err)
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
          disabled={action.status === "approved"}
        />
        <ImagePreviewGrid
          images={action.status === "approved" ? [] : uploadedImages}
          imageUrls={action.status === "approved" ? (action.data as any).imageData || [] : []}
          onRemoveImage={(index) => {
            setUploadedImages((prev) => prev.filter((_, i) => i !== index))
            setUploadedImageUrls((prev) => prev.filter((_, i) => i !== index))
          }}
          editable={action.status !== "approved"}
        />
        <div className="flex items-center justify-between">
          <EnhancedMediaUploadButton
            media={uploadedImages}
            onMediaChange={(newImages: File[]) => {
              setUploadedImages(newImages)
              if (newImages.length === 0) {
                setUploadedImageUrls([])
              }
            }}
            onUpload={handleUpload}
            disabled={action.status === "approved"}
          />
          {action.data.client === "twitter" && action.data.posted?.tweetId ? (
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
    console.log("[FeedItemContent] Rendering repost/like - no upload button here")
    const tweetData =
      action.data.type === "repost" ? action.data.repostedTweet : action.data.likedTweet
    
    // If tweetData is undefined, render a fallback message
    if (!tweetData) {
      return (
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <p className="text-muted-foreground text-sm">
            {action.data.type === "repost" ? "Reposted tweet" : "Liked tweet"} data unavailable
          </p>
        </div>
      )
    }
    
    return (
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <a
          href={`https://x.com/${tweetData.username || 'unknown'}`}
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
              {`@${tweetData.username || 'unknown'}`}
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
            href={`https://x.com/${tweetData.username || 'unknown'}/status/${tweetData.id}`}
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
    const [uploadedImageUrls, setUploadedImageUrls] = useState<
      Array<{ id: string; signedUrl: string }>
    >([])

    const handleUpload = async () => {
      console.log("[Client] handleUpload called with", uploadedImages.length, "images")
      if (uploadedImages.length > 0) {
        try {
          console.log("[Client] Calling uploadUserMediaFiles with", uploadedImages.length, "files")
          const { data, error } = await uploadUserMediaFiles(uploadedImages)

          if (error || !data) {
            console.error("[Client] Upload error:", error)
            toast({
              title: "Error",
              description: error || "Failed to upload images",
              variant: "destructive",
            })
            throw new Error(error || "Failed to upload images")
          } else {
            console.log("[Client] Upload success:", data)
            setUploadedImageUrls(
              data.map((file: any) => ({ id: file.id, signedUrl: file.signedUrl || "" })),
            )
            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        } catch (err: any) {
          console.error("[Client] Upload error:", err)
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
              {action.data.type === "quote" ? "Quoted tweet" : "Original tweet"} data unavailable
            </p>
          </div>
        </div>
      )
    }
    
    return (
      <div className="flex flex-col gap-2">
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          <a
            href={`https://x.com/${tweetData.username || 'unknown'}`}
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
                {`@${tweetData.username || 'unknown'}`}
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
              href={`https://x.com/${tweetData.username || 'unknown'}/status/${tweetData.id}`}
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
            disabled={action.status === "approved"}
          />
          <ImagePreviewGrid
            images={action.status === "approved" ? [] : uploadedImages}
            imageUrls={action.status === "approved" ? (action.data as any).imageData || [] : []}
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
                if (newImages.length === 0) {
                  setUploadedImageUrls([])
                }
              }}
              onUpload={handleUpload}
              disabled={action.status === "approved"}
            />
            {action.data.client === "twitter" && action.data.posted?.tweetId ? (
              <a
                href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted.tweetId}`}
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

  console.log(
    "[FeedItemContent] Unhandled action type:",
    (action.data as any).type,
    "client:",
    (action.data as any).client,
  )
  return null
}
