"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { CheckCircle2 } from "lucide-react"
import { PostVariation } from "@squib/db"
import { processTextContent } from "@/utils/text"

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
      <DialogContent className="max-w-[98vw] max-h-[95vh] w-full p-8">
        <DialogHeader className="mb-6">
          <DialogTitle className="text-2xl">Compare Tone Variants</DialogTitle>
          <DialogDescription className="text-base">
            View all tone variations side-by-side to choose the best fit for your content
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 mb-8">
          <p className="text-base font-medium">{variations.length} variations</p>
          <span className="text-base text-muted-foreground">•</span>
          <p className="text-base text-muted-foreground">
            Currently selected: <span className="capitalize font-medium text-foreground">
              {variations[selectedIndex]?.tone?.label === "original" 
                ? "Original" 
                : variations[selectedIndex]?.tone?.label || variations[selectedIndex]?.style || "Original"}
            </span>
          </p>
        </div>

        <ScrollArea className="h-[calc(95vh-280px)] pr-6">
          <div className="space-y-8 max-w-6xl mx-auto">
            {variations.map((variation, index) => (
              <Card
                key={index}
                className={`p-8 cursor-pointer transition-all ${
                  index === selectedIndex
                    ? "border-2 border-primary bg-primary/5 shadow-lg"
                    : "hover:border-muted-foreground/50 hover:shadow-sm"
                }`}
                onClick={() => handleSelect(index)}
              >
                <div className="space-y-6">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {variation.tone?.label && variation.tone.label !== "original" ? (
                        <Badge variant="outline" className="capitalize font-medium text-base px-4 py-1.5">
                          {variation.tone.label}
                        </Badge>
                      ) : variation.style ? (
                        <Badge variant="secondary" className="font-medium text-base px-4 py-1.5">{variation.style}</Badge>
                      ) : (
                        <Badge className="font-medium text-base px-4 py-1.5">Original</Badge>
                      )}
                      {variation.lengthType && (
                        <Badge variant="outline" className="text-base capitalize px-4 py-1.5">
                          {variation.lengthType}
                        </Badge>
                      )}
                    </div>
                    {index === selectedIndex && (
                      <CheckCircle2 className="h-7 w-7 text-primary flex-shrink-0" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="relative">
                    <div className="text-lg leading-relaxed whitespace-pre-wrap break-words">
                      {processTextContent(variation.content)}
                    </div>
                  </div>

                  {/* Thought Process */}
                  {variation.thought && (
                    <div className="pt-5 border-t space-y-3">
                      <p className="text-base font-semibold text-foreground uppercase tracking-wide">Reasoning</p>
                      <p className="text-base leading-relaxed text-muted-foreground">{variation.thought}</p>
                    </div>
                  )}

                  {/* Tone Attributes */}
                  {variation.tone?.attributes && (
                    <div className="pt-5 border-t space-y-4">
                      <p className="text-base font-semibold text-foreground uppercase tracking-wide">Tone Attributes</p>
                      <div className="grid grid-cols-4 gap-6 text-base">
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Formality</span>
                          <span className="font-semibold text-foreground capitalize">{variation.tone.attributes.formality}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Emotion</span>
                          <span className="font-semibold text-foreground capitalize">{variation.tone.attributes.emotion}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Directness</span>
                          <span className="font-semibold text-foreground capitalize">{variation.tone.attributes.directness}</span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <span className="text-muted-foreground font-medium">Complexity</span>
                          <span className="font-semibold text-foreground capitalize">{variation.tone.attributes.complexity}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Objectives */}
                  {variation.objectives && variation.objectives.length > 0 && (
                    <div className="pt-5 border-t space-y-3">
                      <p className="text-base font-semibold text-foreground uppercase tracking-wide">Objectives</p>
                      <ul className="space-y-2.5">
                        {variation.objectives.slice(0, 3).map((objective, i) => (
                          <li key={i} className="text-base flex items-start gap-3 text-muted-foreground">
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

        <div className="flex justify-between items-center pt-6 border-t gap-4 mt-2">
          <div className="flex items-center gap-3">
            <div className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
            <p className="text-base font-medium text-foreground">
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

