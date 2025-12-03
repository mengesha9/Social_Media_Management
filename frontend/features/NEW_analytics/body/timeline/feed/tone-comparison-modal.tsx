"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { processTextContent } from "@/utils/text"
import { PostVariation } from "@squib/db"
import { CheckCircle2 } from "lucide-react"
import { useState } from "react"

type ToneComparisonModalProps = {
  variations: PostVariation[]
  selectedIndex: number
  onSelect: (index: number) => void
  trigger?: React.ReactNode
}

export function ToneComparisonModal({
  variations,
  selectedIndex,
  onSelect,
  trigger,
}: ToneComparisonModalProps) {
  const [open, setOpen] = useState(false)

  const handleSelect = (index: number) => {
    onSelect(index)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            Compare All ({variations.length})
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[95vh] w-full max-w-[98vw] p-8">
        <DialogHeader className="mb-6">
          <DialogTitle className="text-2xl">Compare Tone Variants</DialogTitle>
          <DialogDescription className="text-base">
            View all tone variations side-by-side to choose the best fit for your content
          </DialogDescription>
        </DialogHeader>

        <div className="mb-8 flex items-center gap-3">
          <p className="text-base font-medium">{variations.length} variations</p>
          <span className="text-muted-foreground text-base">•</span>
          <p className="text-muted-foreground text-base">
            Currently selected:{" "}
            <span className="text-foreground font-medium capitalize">
              {variations[selectedIndex]?.tone?.label === "original"
                ? "Original"
                : variations[selectedIndex]?.tone?.label ||
                  variations[selectedIndex]?.style ||
                  "Original"}
            </span>
          </p>
        </div>

        <ScrollArea className="h-[calc(95vh-280px)] pr-6">
          <div className="mx-auto max-w-6xl space-y-8">
            {variations.map((variation, index) => (
              <Card
                key={index}
                className={`cursor-pointer p-8 transition-all ${
                  index === selectedIndex
                    ? "border-primary bg-primary/5 border-2 shadow-lg"
                    : "hover:border-muted-foreground/50 hover:shadow-sm"
                }`}
                onClick={() => handleSelect(index)}
              >
                <div className="space-y-6">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {variation.tone?.label && variation.tone.label !== "original" ? (
                        <Badge
                          variant="outline"
                          className="px-4 py-1.5 text-base font-medium capitalize"
                        >
                          {variation.tone.label}
                        </Badge>
                      ) : variation.style ? (
                        <Badge variant="secondary" className="px-4 py-1.5 text-base font-medium">
                          {variation.style}
                        </Badge>
                      ) : (
                        <Badge className="px-4 py-1.5 text-base font-medium">Original</Badge>
                      )}
                      {variation.lengthType && (
                        <Badge variant="outline" className="px-4 py-1.5 text-base capitalize">
                          {variation.lengthType}
                        </Badge>
                      )}
                    </div>
                    {index === selectedIndex && (
                      <CheckCircle2 className="text-primary h-7 w-7 flex-shrink-0" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="relative">
                    <div className="text-lg leading-relaxed break-words whitespace-pre-wrap">
                      {processTextContent(variation.content)}
                    </div>
                  </div>

                  {/* Thought Process */}
                  {variation.thought && (
                    <div className="space-y-3 border-t pt-5">
                      <p className="text-foreground text-base font-semibold tracking-wide uppercase">
                        Reasoning
                      </p>
                      <p className="text-muted-foreground text-base leading-relaxed">
                        {variation.thought}
                      </p>
                    </div>
                  )}

                  {/* Tone Attributes */}
                  {variation.tone?.attributes && (
                    <div className="space-y-4 border-t pt-5">
                      <p className="text-foreground text-base font-semibold tracking-wide uppercase">
                        Tone Attributes
                      </p>
                      <div className="grid grid-cols-4 gap-6 text-base">
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Formality</span>
                          <span className="text-foreground font-semibold capitalize">
                            {variation.tone.attributes.formality}
                          </span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Emotion</span>
                          <span className="text-foreground font-semibold capitalize">
                            {variation.tone.attributes.emotion}
                          </span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Directness</span>
                          <span className="text-foreground font-semibold capitalize">
                            {variation.tone.attributes.directness}
                          </span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Complexity</span>
                          <span className="text-foreground font-semibold capitalize">
                            {variation.tone.attributes.complexity}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Objectives */}
                  {variation.objectives && variation.objectives.length > 0 && (
                    <div className="space-y-3 border-t pt-5">
                      <p className="text-foreground text-base font-semibold tracking-wide uppercase">
                        Objectives
                      </p>
                      <ul className="space-y-2.5">
                        {variation.objectives.slice(0, 3).map((objective, i) => (
                          <li
                            key={i}
                            className="text-muted-foreground flex items-start gap-3 text-base"
                          >
                            <span className="text-primary text-lg leading-none">•</span>
                            <span className="flex-1">{objective}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </ScrollArea>

        <div className="mt-2 flex items-center justify-between gap-4 border-t pt-6">
          <div className="flex items-center gap-3">
            <div className="bg-primary h-2.5 w-2.5 animate-pulse rounded-full" />
            <p className="text-foreground text-base font-medium">
              Click any variant to select and close
            </p>
          </div>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
