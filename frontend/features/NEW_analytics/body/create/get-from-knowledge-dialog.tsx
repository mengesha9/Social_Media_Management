"use client"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/utils/ui/utils"
import { BookOpenIcon, CheckIcon, ImageIcon, VideoIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { ImageUpload, VideoUpload, useAgentAnalytics } from "../../analytics-provider"

interface GetFromKnowledgeDialogProps {
  selectedImages: string[]
  addImage: (image: ImageUpload) => void
  addVideo?: (video: VideoUpload) => void
}

export default function GetFromKnowledgeDialog({
  selectedImages,
  addImage,
  addVideo,
}: GetFromKnowledgeDialogProps) {
  const { agentData, setAgentData } = useAgentAnalytics()
  const [selectedImage, setSelectedImage] = useState<ImageUpload | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<VideoUpload | null>(null)
  const [activeTab, setActiveTab] = useState<"images" | "videos">("images")
  const [isOpen, setIsOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const supabase = createClient()

  // Fetch fresh images and videos when modal opens
  useEffect(() => {
    if (isOpen) {
      refreshMedia()
    }
  }, [isOpen])

  const refreshMedia = async () => {
    setIsRefreshing(true)
    try {
      // Fetch fresh images
      const { data: freshImages, error: imagesError } = await supabase
        .from("image_uploads")
        .select("*")
        .eq("agent_id", agentData.id)
        .order("created_at", { ascending: false })

      // Fetch fresh videos
      const { data: freshVideos, error: videosError } = await supabase
        .from("video_uploads")
        .select("*")
        .eq("agent_id", agentData.id)
        .order("created_at", { ascending: false })

      if (imagesError) throw imagesError
      if (videosError) throw videosError

      // Get signed URLs for images
      if (freshImages && freshImages.length > 0) {
        const { data: imageSignedData, error: imageSignedError } = await supabase.storage
          .from("agent-create-files")
          .createSignedUrls(
            freshImages.map((img) => img.path),
            3600,
          )

        if (!imageSignedError && imageSignedData) {
          const imagesWithUrls = freshImages.map((img, index) => ({
            ...img,
            signedUrl: imageSignedData[index].signedUrl,
          }))

          setAgentData((prev) => ({
            ...prev,
            images: imagesWithUrls,
          }))
        }
      } else {
        setAgentData((prev) => ({
          ...prev,
          images: freshImages || [],
        }))
      }

      // Get signed URLs for videos
      if (freshVideos && freshVideos.length > 0) {
        const { data: videoSignedData, error: videoSignedError } = await supabase.storage
          .from("agent-create-files")
          .createSignedUrls(
            freshVideos.map((vid) => vid.path),
            3600,
          )

        if (!videoSignedError && videoSignedData) {
          const videosWithUrls = freshVideos.map((vid, index) => ({
            ...vid,
            signedUrl: videoSignedData[index].signedUrl,
          }))

          setAgentData((prev) => ({
            ...prev,
            videos: videosWithUrls,
          }))
        }
      } else {
        setAgentData((prev) => ({
          ...prev,
          videos: freshVideos || [],
        }))
      }
    } catch (error) {
      // Silently fail - user can still see existing media
      console.log("Could not refresh media, showing cached data")
    } finally {
      setIsRefreshing(false)
    }
  }

  const availableImages = (agentData.images?.filter((img) => !selectedImages.includes(img.name)) ||
    []) as ImageUpload[]

  const availableVideos = (agentData.videos || []) as VideoUpload[]

  const handleAddImage = () => {
    if (selectedImage) {
      addImage(selectedImage)
      setSelectedImage(null)
      setIsOpen(false)
    }
  }

  const handleAddVideo = () => {
    if (selectedVideo && addVideo) {
      addVideo(selectedVideo)
      setSelectedVideo(null)
      setIsOpen(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" type="button" size="sm" className="w-full gap-2 text-sm">
          <BookOpenIcon className="size-4" />
          Add from Knowledge
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add from Knowledge</DialogTitle>
          <DialogDescription>
            Select an image or video from your agent's knowledge base to add to this post.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "images" | "videos")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="images">
              <ImageIcon className="mr-2 h-4 w-4" />
              Images ({availableImages.length})
            </TabsTrigger>
            <TabsTrigger value="videos">
              <VideoIcon className="mr-2 h-4 w-4" />
              Videos ({availableVideos.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="images" className="mt-4">
            {isRefreshing ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="text-muted-foreground border-primary mb-4 size-12 animate-spin rounded-full border-4 border-t-transparent" />
                <p className="text-muted-foreground">Loading latest images...</p>
              </div>
            ) : availableImages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ImageIcon className="text-muted-foreground mb-4 size-12" />
                <p className="text-muted-foreground mb-2">No images available</p>
                <p className="text-muted-foreground text-sm">
                  All images from the knowledge base are already added, or there are no images in
                  the knowledge base.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[400px] pr-4">
                <div className="grid grid-cols-3 gap-4 p-1">
                  {availableImages.map((image) => {
                    if (!image.signedUrl) {
                      return <p key={image.id}>Loading...</p>
                    }

                    return (
                      <div
                        key={image.id}
                        className={cn(
                          "relative cursor-pointer overflow-hidden rounded-lg border-2 transition-all",
                          selectedImage?.id === image.id
                            ? "border-primary ring-primary ring-2 ring-offset-2"
                            : "border-muted hover:border-muted-foreground/50",
                        )}
                        onClick={() => setSelectedImage(image)}
                      >
                        <div className="relative aspect-square">
                          <img
                            src={image.signedUrl}
                            alt={image.name}
                            className="size-full object-cover"
                          />
                          {selectedImage?.id === image.id && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                              <div className="bg-primary rounded-full p-2">
                                <CheckIcon className="text-primary-foreground size-6" />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="p-2">
                          <p className="line-clamp-1 text-xs font-medium" title={image.name}>
                            {image.name}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="videos" className="mt-4">
            {isRefreshing ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="text-muted-foreground border-primary mb-4 size-12 animate-spin rounded-full border-4 border-t-transparent" />
                <p className="text-muted-foreground">Loading latest videos...</p>
              </div>
            ) : availableVideos.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <VideoIcon className="text-muted-foreground mb-4 size-12" />
                <p className="text-muted-foreground mb-2">No videos available</p>
                <p className="text-muted-foreground text-sm">
                  There are no videos in the knowledge base yet.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[400px] pr-4">
                <div className="grid grid-cols-3 gap-4 p-1">
                  {availableVideos.map((video) => {
                    if (!video.signedUrl) {
                      return <p key={video.id}>Loading...</p>
                    }

                    return (
                      <div
                        key={video.id}
                        className={cn(
                          "relative cursor-pointer overflow-hidden rounded-lg border-2 transition-all",
                          selectedVideo?.id === video.id
                            ? "border-primary ring-primary ring-2 ring-offset-2"
                            : "border-muted hover:border-muted-foreground/50",
                        )}
                        onClick={() => setSelectedVideo(video)}
                      >
                        <div className="relative aspect-square">
                          <video
                            src={video.signedUrl}
                            className="h-full w-full max-w-full object-cover"
                            preload="metadata"
                            muted
                          />
                          {selectedVideo?.id === video.id && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                              <div className="bg-primary rounded-full p-2">
                                <CheckIcon className="text-primary-foreground size-6" />
                              </div>
                            </div>
                          )}
                          <div className="absolute right-1 bottom-1 rounded bg-black/70 px-1.5 py-0.5">
                            <VideoIcon className="h-3 w-3 text-white" />
                          </div>
                        </div>
                        <div className="p-2">
                          <p className="line-clamp-1 text-xs font-medium" title={video.name}>
                            {video.name}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost" type="button">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              type="button"
              onClick={activeTab === "images" ? handleAddImage : handleAddVideo}
              disabled={
                activeTab === "images"
                  ? !selectedImage || availableImages.length === 0
                  : !selectedVideo || availableVideos.length === 0 || !addVideo
              }
            >
              {activeTab === "images" ? "Add Image" : "Add Video"}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
