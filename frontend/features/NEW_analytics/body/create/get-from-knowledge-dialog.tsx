"use client"
import React, { useState, useEffect } from "react"
import { ImageUpload, useAgentAnalytics } from "../../analytics-provider"
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { BookOpenIcon, CheckIcon } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/utils/ui/utils"
import { createClient } from "@/lib/supabase/client"

interface GetFromKnowledgeDialogProps {
  selectedImages: string[]
  addImage: (image: ImageUpload) => void
}

export default function GetFromKnowledgeDialog({
  selectedImages,
  addImage,
}: GetFromKnowledgeDialogProps) {
  const { agentData, setAgentData } = useAgentAnalytics()
  const [selectedImage, setSelectedImage] = useState<ImageUpload | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const supabase = createClient()

  // Fetch fresh images when modal opens
  useEffect(() => {
    if (isOpen) {
      refreshImages()
    }
  }, [isOpen])

  const refreshImages = async () => {
    setIsRefreshing(true)
    try {
      // Fetch fresh images directly from Supabase
      const { data: freshImages, error: fetchError } = await supabase
        .from("image_uploads")
        .select("*")
        .eq("agent_id", agentData.id)
        .order("created_at", { ascending: false })
      
      if (fetchError) throw fetchError
      
      if (freshImages && freshImages.length > 0) {
        // Get signed URLs for all images
        const { data: signedData, error: signedError } = await supabase.storage
          .from("agent-create-files")
          .createSignedUrls(
            freshImages.map((img) => img.path),
            3600
          )
        
        if (!signedError && signedData) {
          const imagesWithUrls = freshImages.map((img, index) => ({
            ...img,
            signedUrl: signedData[index].signedUrl,
          }))
          
          // Update agent data with fresh images
          setAgentData((prev) => ({
            ...prev,
            images: imagesWithUrls,
          }))
        }
      } else {
        // No new images, just keep existing ones
        setAgentData((prev) => ({
          ...prev,
          images: freshImages || [],
        }))
      }
    } catch (error) {
      // Silently fail - user can still see existing images
      console.log("Could not refresh images, showing cached data")
    } finally {
      setIsRefreshing(false)
    }
  }

  const availableImages = (agentData.images?.filter((img) => !selectedImages.includes(img.name)) ||
    []) as ImageUpload[]

  const handleAddImage = () => {
    if (selectedImage) {
      addImage(selectedImage)
      setSelectedImage(null)
      setIsOpen(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" type="button" className="w-full md:flex-shrink-0">
          Add from Knowledge <BookOpenIcon className="ml-2 size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add from Knowledge</DialogTitle>
          <DialogDescription>
            Select an image from your agent's knowledge base to add to this post.
          </DialogDescription>
        </DialogHeader>

        {isRefreshing ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="text-muted-foreground mb-4 size-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-muted-foreground">Loading latest images...</p>
          </div>
        ) : availableImages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpenIcon className="text-muted-foreground mb-4 size-12" />
            <p className="text-muted-foreground mb-2">No images available</p>
            <p className="text-muted-foreground text-sm">
              All images from the knowledge base are already added, or there are no images in the
              knowledge base.
            </p>
          </div>
        ) : (
          <ScrollArea className="h-[400px] pr-4">
            <div className="grid grid-cols-3 gap-4 p-1">
              {availableImages.map((image) => {
                if (!image.signedUrl) {
                  return <p>Loading...</p>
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

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost" type="button">
              Cancel
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              type="button"
              onClick={handleAddImage}
              disabled={!selectedImage || availableImages.length === 0}
            >
              Add Image
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
