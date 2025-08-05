"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Sparkles, Loader2, ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { EditableText } from "@/components/custom/editable-text"
import { toast } from "@/utils/toast"

interface Variation {
  post?: string
  reply?: string
  quote?: string
  thought: string
  style?: string
  objectives?: string[]
  lengthType?: "shorter" | "standard" | "longer"
}

interface EditableTextWithVariationsProps {
  value: string
  onSave: (newValue: string, variationIndex?: number) => Promise<void>
  onGenerateVariations: () => Promise<Variation[]>
  className?: string
  disabled?: boolean
  actionType: "post" | "reply" | "quote"
  initialVariations?: Variation[]
  hideGenerateButton?: boolean
}

export function EditableTextWithVariations({
  value,
  onSave,
  onGenerateVariations,
  className = "",
  disabled = false,
  actionType,
  initialVariations = [],
  hideGenerateButton = false,
}: EditableTextWithVariationsProps) {
  const [variations, setVariations] = useState<Variation[]>(initialVariations)
  const [selectedVariation, setSelectedVariation] = useState<number>(-1) // -1 means original
  const [isGeneratingVariations, setIsGeneratingVariations] = useState(false)
  const [hasVariations, setHasVariations] = useState(initialVariations.length > 0)

  const displayContent = selectedVariation === -1 
    ? value 
    : (variations[selectedVariation]?.[actionType] || value)

  const handleGenerateVariations = async () => {
    if (isGeneratingVariations) return

    setIsGeneratingVariations(true)
    try {
      toast({
        title: "Generating variations...",
        description: "This will use ~8k tokens to create 4 alternative versions.",
      })

      const newVariations = await onGenerateVariations()
      setVariations(newVariations)
      setHasVariations(true)
      
      toast({
        title: "✨ Variations generated!",
        description: `Created ${newVariations.length} alternative versions. Use the dropdown to select one.`,
      })
    } catch (error) {
      console.error("Failed to generate variations:", error)
      toast({
        title: "Error generating variations",
        description: "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsGeneratingVariations(false)
    }
  }

  const handleSave = async (newValue: string) => {
    await onSave(newValue, selectedVariation === -1 ? undefined : selectedVariation)
  }

  return (
    <div className="space-y-2">
      {/* Variation Selection and Generation */}
      <div className="flex items-center justify-between gap-2">
        {hasVariations && (
          <DropdownMenu>
            <TooltipProvider>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-muted-foreground/30 hover:border-muted-foreground/50 h-7 flex-shrink-0 px-2.5 text-xs font-normal"
                    >
                      <span className="text-muted-foreground hidden sm:inline">Version:</span>
                      <span className="font-medium">
                        {selectedVariation === -1 ? "Original" : `Option ${selectedVariation + 2}`}
                      </span>
                      <ChevronDown className="ml-1.5 h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  align="center"
                  className="bg-background/95 border-border text-muted-foreground text-xs backdrop-blur-sm"
                >
                  Choose {actionType} variation
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DropdownMenuContent
              align="start"
              className="max-h-[70vh] w-[420px] overflow-y-auto antialiased sm:w-[480px]"
            >
              <DropdownMenuLabel className="px-3 py-2 font-medium">
                {actionType === "post" ? "Post" : actionType === "reply" ? "Reply" : "Quote"} Variations
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => setSelectedVariation(-1)}
                className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
              >
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="min-w-[80px] text-sm font-medium">Original</span>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                      original
                    </span>
                  </div>
                </div>
                <span className="text-muted-foreground/70 text-xs">
                  {value.length} characters
                </span>
              </DropdownMenuItem>

              {variations.map((variation, index) => (
                <DropdownMenuItem
                  key={index}
                  onClick={() => setSelectedVariation(index)}
                  className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
                >
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="min-w-[80px] text-sm font-medium">Option {index + 2}</span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {variation.lengthType && (
                        <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                          {variation.lengthType}
                        </span>
                      )}
                      {variation.style && (
                        <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                          {variation.style}
                        </span>
                      )}
                    </div>
                  </div>
                  {variation.objectives?.[0] && (
                    <span className="text-muted-foreground line-clamp-1 text-xs">
                      {variation.objectives[0]}
                    </span>
                  )}
                  <span className="text-muted-foreground/70 text-xs">
                    {(variation[actionType] || "").length} characters
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

{!hideGenerateButton && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateVariations}
                  disabled={isGeneratingVariations || disabled}
                  className="gap-2 text-xs"
                >
                  {isGeneratingVariations ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {isGeneratingVariations ? "Generating..." : "Generate Variations"}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Generate 4 alternative versions (+8k tokens)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {/* Editable Text */}
      <EditableText
        value={displayContent}
        onSave={handleSave}
        className={className}
        disabled={disabled}
      />
    </div>
  )
}