"use client"
import React, { useState } from "react"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface GetFromKnowledgeDialogProps {
  selectedImages: string[]
  addImage: (image: ImageUpload) => void
}

export default function GetFromKnowledgeDialog({
  selectedImages,
  addImage,
}: GetFromKnowledgeDialogProps) {
  const { agentData } = useAgentAnalytics()
  const [selectedImage, setSelectedImage] = useState<ImageUpload | null>(null)

  const availableImages = (agentData.images?.filter((img) => !selectedImages.includes(img.name)) ||
    []) as ImageUpload[]

  const handleAddImage = () => {
    if (selectedImage) {
      addImage(selectedImage)
      setSelectedImage(null)
    }
  }

  return (
    <Dialog>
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

        {availableImages.length === 0 ? (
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
                      `relative ${image.ai_summary ? "cursor-pointer" : ""} overflow-hidden rounded-lg border-2 transition-all`,
                      selectedImage?.id === image.id
                        ? "border-primary ring-primary ring-2 ring-offset-2"
                        : `${image.ai_summary ? "hover:border-muted-foreground/50" : "opacity-50"} border-muted`,
                    )}
                    onClick={image.ai_summary ? () => setSelectedImage(image) : undefined}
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
                      {image.ai_summary ? (
                        <div className="mt-1 flex items-center gap-1">
                          <div className="bg-success-background border-success-border size-2 rounded-full border" />
                          <span className="text-muted-foreground text-xs">AI analyzed</span>
                        </div>
                      ) : (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="mt-1 flex items-center gap-1">
                              <div className="bg-muted size-2 rounded-full border" />
                              <span className="text-muted-foreground text-xs">Analyzing...</span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>This image is currently being analyzed and will be ready soon.</p>
                          </TooltipContent>
                        </Tooltip>
                      )}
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
