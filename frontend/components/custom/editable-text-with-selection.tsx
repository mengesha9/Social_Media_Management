import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { MessageSquareIcon, RotateCcwIcon, SparklesIcon } from "lucide-react"
import React, { useEffect, useRef, useState } from "react"
import ReactDOM from "react-dom"

// Global tooltip manager - much simpler approach
const globalTooltipManager = {
  activeTooltip: null as any,
  setActive(component: any) {
    if (this.activeTooltip && this.activeTooltip !== component) {
      this.activeTooltip.closeTooltip()
    }
    this.activeTooltip = component
  },
  clear(component: any) {
    if (this.activeTooltip === component) {
      this.activeTooltip = null
    }
  },
}

interface EditableTextWithSelectionProps {
  value: string
  onSave: (newValue: string) => Promise<void>
  onRewriteSelection?: (
    selectedText: string,
    fullText: string,
    startIndex: number,
    endIndex: number,
    customPrompt?: string,
  ) => Promise<string>
  className?: string
  placeholder?: string
  multiline?: boolean
  disabled?: boolean
  actionId?: string // Add action ID for unique identification
  editable?: boolean // Simple flag to control AI rewrite popup
}

export function EditableTextWithSelection({
  value,
  onSave,
  onRewriteSelection,
  className,
  placeholder = "Click to edit...",
  multiline = true,
  disabled = false,
  actionId,
  editable = true, // Default to true for backward compatibility
}: EditableTextWithSelectionProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const [displayValue, setDisplayValue] = useState(value)
  const [isSaving, setIsSaving] = useState(false)

  // Keep displayValue in sync with value prop
  React.useEffect(() => {
    setDisplayValue(value)
    setEditValue(value)
  }, [value])
  const [isRewriting, setIsRewriting] = useState(false)

  // Selection state
  const [selectedText, setSelectedText] = useState("")
  const [selectionStart, setSelectionStart] = useState(0)
  const [selectionEnd, setSelectionEnd] = useState(0)
  const [showSelectionTooltip, setShowSelectionTooltip] = useState(false)
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 })

  // Expanded rewrite state
  const [isExpanded, setIsExpanded] = useState(false)
  const [showExpandedContent, setShowExpandedContent] = useState(false)
  const [rewritePrompt, setRewritePrompt] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [isInteractionLocked, setIsInteractionLocked] = useState(false)
  const [isEditAllMode, setIsEditAllMode] = useState(false)

  // Component reference for global tooltip management
  const componentRef = useRef({
    closeTooltip: () => {
      setShowSelectionTooltip(false)
      setIsExpanded(false)
      setShowExpandedContent(false)
      setRewritePrompt("")
      setIsProcessing(false)
      setIsInteractionLocked(false)
      setIsEditAllMode(false)
    },
  })

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const divRef = useRef<HTMLDivElement>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setEditValue(value)
    setDisplayValue(value)
  }, [value])

  useEffect(() => {
    if (isEditing) {
      const timeoutId = setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus()
          textareaRef.current.select()
          textareaRef.current.style.height = "auto"
          textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
        }
      }, 100)

      return () => clearTimeout(timeoutId)
    }
  }, [isEditing])

  const actionIdRef = React.useRef<string | undefined>(actionId)
  React.useEffect(() => {
    actionIdRef.current = actionId
  }, [actionId])

  // Handle text selection using a more robust approach
  useEffect(() => {
    const normalize = (s: string) =>
      (s ?? "")
        .replace(/\u00A0/g, " ")
        .replace(/\s+/g, " ")
        .trim()

    const evaluateSelection = () => {
      try {
        if (isExpanded || !editable || !actionId) {
          return
        }

        // Edit mode (textarea) selection
        if (isEditing && textareaRef.current) {
          const ta = textareaRef.current
          const start = ta.selectionStart ?? 0
          const end = ta.selectionEnd ?? 0
          if (start === end) {
            setShowSelectionTooltip(false)
            return
          }

          const rawSelected = ta.value.slice(start, end)
          const selected = normalize(rawSelected)
          if (selected.length < 1) {
            setShowSelectionTooltip(false)
            return
          }

          // Position tooltip approximately relative to the textarea
          const taRect = ta.getBoundingClientRect()
          const tooltipWidth = 180
          const approxHeight = 40
          const x = Math.min(
            Math.max(taRect.left + taRect.width / 2, tooltipWidth / 2),
            window.innerWidth - tooltipWidth / 2,
          )
          const y =
            taRect.top - approxHeight - 12 > 20
              ? taRect.top - approxHeight - 12
              : taRect.bottom + 12

          setSelectedText(rawSelected)
          setSelectionStart(start)
          setSelectionEnd(end)
          setTooltipPosition({ x, y })
          setShowSelectionTooltip(true)
          globalTooltipManager.setActive(componentRef.current)
          return
        }

        // Read-only div selection
        if (!divRef.current) {
          setShowSelectionTooltip(false)
          return
        }

        const sel = window.getSelection()
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
          setShowSelectionTooltip(false)
          return
        }

        const range = sel.getRangeAt(0)
        const container = divRef.current
        const cac = range.commonAncestorContainer
        const anchorNode = sel.anchorNode
        const focusNode = sel.focusNode
        const intersects = (range as any).intersectsNode
          ? (range as any).intersectsNode(container)
          : container.contains(anchorNode) && container.contains(focusNode)
        const inContainer = container === cac || container.contains(cac) || intersects
        if (!inContainer) {
          setShowSelectionTooltip(false)
          return
        }

        const rawSelected = sel.toString()
        const selected = normalize(rawSelected)
        if (selected.length < 1) {
          setShowSelectionTooltip(false)
          return
        }

        const fullRange = document.createRange()
        fullRange.selectNodeContents(container)
        const preRange = fullRange.cloneRange()
        try {
          preRange.setEnd(range.startContainer, range.startOffset)
        } catch {}
        const preText = normalize(preRange.toString())
        const startOffset = preText.length
        const endOffset = startOffset + selected.length

        const rect = range.getBoundingClientRect()
        const tooltipWidth = 180
        const approxHeight = 40
        const x = Math.min(
          Math.max(rect.left + rect.width / 2, tooltipWidth / 2),
          window.innerWidth - tooltipWidth / 2,
        )
        const y =
          rect.bottom + 16 + approxHeight < window.innerHeight - 20
            ? rect.bottom + 16
            : rect.top - approxHeight - 16

        setSelectedText(rawSelected)
        setSelectionStart(startOffset)
        setSelectionEnd(endOffset)
        setTooltipPosition({ x, y })
        setShowSelectionTooltip(true)
        globalTooltipManager.setActive(componentRef.current)
      } catch (err) {
        console.error(
          `🚨 [${actionId?.substring(0, 8) || "unknown"}] Selection error:`,
          err instanceof Error ? err.message : err,
        )
        setShowSelectionTooltip(false)
      }
    }

    const handleMouseUp = () => evaluateSelection()
    const handleSelectionChange = () => evaluateSelection()
    const handleSelectStart = () => {
      // no-op to avoid premature hiding during selection gestures
    }

    document.addEventListener("mouseup", handleMouseUp)
    document.addEventListener("selectionchange", handleSelectionChange)
    document.addEventListener("selectstart", handleSelectStart)
    return () => {
      document.removeEventListener("mouseup", handleMouseUp)
      document.removeEventListener("selectionchange", handleSelectionChange)
      document.removeEventListener("selectstart", handleSelectStart)
    }
  }, [isEditing, isExpanded, editable, actionId])

  // Handle clicking outside to hide tooltip - simplified
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Don't process if we're not showing tooltip or if processing
      if (!showSelectionTooltip || isProcessing) return

      const clickedTarget = event.target as Node

      // Don't hide if clicking within the tooltip or the original div
      const clickedInTooltip = tooltipRef.current?.contains(clickedTarget)
      const clickedInDiv = divRef.current?.contains(clickedTarget)

      if (!clickedInTooltip && !clickedInDiv) {
        setShowSelectionTooltip(false)
        setIsExpanded(false)
        setShowExpandedContent(false)
        setRewritePrompt("")
        setIsInteractionLocked(false)
        setIsEditAllMode(false)
        globalTooltipManager.clear(componentRef.current)
      }
    }

    if (showSelectionTooltip) {
      // Use a slight delay to prevent conflicts with the mouseup handler
      const timeoutId = setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside)
      }, 50)

      return () => {
        clearTimeout(timeoutId)
        document.removeEventListener("mousedown", handleClickOutside)
      }
    }
  }, [showSelectionTooltip, isProcessing, actionId])

  // Hide tooltip on scroll - but not when expanded or processing
  useEffect(() => {
    const handleScroll = () => {
      if (showSelectionTooltip && !isExpanded && !isProcessing) {
        setShowSelectionTooltip(false)
        setRewritePrompt("")
        globalTooltipManager.clear(componentRef.current)
      }
    }

    if (showSelectionTooltip && !isExpanded && !isProcessing) {
      window.addEventListener("scroll", handleScroll, true)
      return () => window.removeEventListener("scroll", handleScroll, true)
    }
  }, [showSelectionTooltip, isExpanded, isProcessing, actionId])

  const handleSave = async () => {
    if (editValue.trim() === value.trim()) {
      setIsEditing(false)
      return
    }

    setIsSaving(true)
    try {
      await onSave(editValue.trim())
      setDisplayValue(editValue.trim())
      setIsEditing(false)
      setShowSelectionTooltip(false)
    } catch (error) {
      console.error("Failed to save:", error)
      setEditValue(value)
      setDisplayValue(value)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditValue(value)
    setIsEditing(false)
    setShowSelectionTooltip(false)
  }

  const handleRewriteClick = () => {
    setIsInteractionLocked(true)
    setIsExpanded(true)
    setRewritePrompt("")
    setIsEditAllMode(false)

    // Show content immediately - let CSS handle the animation
    setShowExpandedContent(true)

    // Unlock after everything is stable
    setTimeout(() => {
      setIsInteractionLocked(false)
    }, 400) // Faster unlock timing
  }

  const handleEditAllClick = () => {
    // IMPORTANT: Clear any existing browser selection to prevent contamination
    window.getSelection()?.removeAllRanges()

    // Clear the stale selectedText state to prevent contamination
    setSelectedText("")

    // Lock interactions temporarily to prevent immediate dismissal
    setIsInteractionLocked(true)
    setIsExpanded(true)
    setRewritePrompt("")
    setIsEditAllMode(true) // This is for full text rewrite

    // Show content immediately - let CSS handle the animation
    setShowExpandedContent(true)

    // Unlock after everything is stable
    setTimeout(() => {
      setIsInteractionLocked(false)
    }, 400) // Faster unlock timing
  }

  const handleProcessRewrite = async () => {
    if (!onRewriteSelection || isProcessing) return

    setIsProcessing(true)
    try {
      let rewrittenText: string
      let newText: string

      // Prepare custom prompt if user provided one
      const customPrompt = rewritePrompt.trim() || undefined

      if (isEditAllMode) {
        // For edit all mode, rewrite the entire text
        // Use displayValue (what user sees) instead of value prop (which might be stale)
        const fullText = displayValue || value

        rewrittenText = await onRewriteSelection(
          fullText,
          fullText,
          0,
          fullText.length,
          customPrompt,
        )

        newText = rewrittenText
      } else {
        // For selected text mode - AI will rewrite the ENTIRE post with the selected section improved
        if (!selectedText) {
          console.error("EditableTextWithSelection - No selected text")
          return
        }

        // Use displayValue (what user sees) instead of value prop (which might be stale)
        const textToSend = displayValue || value

        if (!textToSend || textToSend.trim().length === 0) {
          toast({
            title: "Cannot rewrite",
            description: "The post content is empty. Please refresh the page and try again.",
            variant: "destructive",
          })
          return
        }

        // Call the rewrite function - AI will return the ENTIRE post with the selected section improved
        rewrittenText = await onRewriteSelection(
          selectedText,
          textToSend,
          selectionStart,
          selectionEnd,
          customPrompt,
        )

        newText = rewrittenText
      }

      // Save the new text
      await onSave(newText)

      setDisplayValue(newText)
      setEditValue(newText) // Also update editValue to ensure consistency
      setShowSelectionTooltip(false)
      setIsExpanded(false)
      setRewritePrompt("")
      setIsEditAllMode(false)

      // Clear selection
      window.getSelection()?.removeAllRanges()

      toast({
        title: "Text rewritten",
        description: isEditAllMode
          ? "The entire text has been rewritten successfully."
          : "The selected text has been rewritten successfully.",
      })
    } catch (error) {
      console.error("EditableTextWithSelection - Failed to rewrite text:", error)
      toast({
        title: "Error",
        description: "Failed to rewrite the text. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCancelRewrite = () => {
    setShowExpandedContent(false)
    setTimeout(() => {
      setIsExpanded(false)
    }, 50) // Small delay to hide content first
    setRewritePrompt("")
    setIsProcessing(false)
    setIsEditAllMode(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleCancel()
    } else if (e.key === "Enter" && !e.shiftKey && !multiline) {
      e.preventDefault()
      handleSave()
    } else if (e.key === "Enter" && e.metaKey) {
      e.preventDefault()
      handleSave()
    }
  }

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const maxLength = 5000
    const sanitizedValue = e.target.value.slice(0, maxLength)
    setEditValue(sanitizedValue)
    e.target.style.height = "auto"
    e.target.style.height = `${e.target.scrollHeight}px`
  }

  if (isEditing) {
    return (
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={editValue}
          onChange={handleTextareaChange}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className={cn(
            "border-border bg-background focus:ring-ring focus:border-ring w-full resize-none rounded-md border px-3 py-2 text-sm transition-all focus:ring-1 focus:ring-offset-0 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          disabled={isSaving}
          rows={1}
          style={{ minHeight: "2.5rem" }}
        />
        {isSaving && (
          <div className="bg-background/50 absolute inset-0 flex items-center justify-center rounded-md">
            <span className="text-muted-foreground text-sm">Saving...</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <TooltipProvider>
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <div
              ref={divRef}
              onClick={() => {
                if (disabled) return
                const sel = window.getSelection?.()
                // If user has selected text, do NOT enter edit mode
                if (sel && !sel.isCollapsed) return
                setIsEditing(true)
                // Don't show selection tooltip when entering edit mode
                setShowSelectionTooltip(false)
              }}
              className={cn(
                "hover:bg-muted/50 relative cursor-text rounded-md px-3 py-2 transition-colors select-text",
                disabled && "cursor-not-allowed opacity-50",
                className,
              )}
              role="textbox"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault()
                  if (!disabled) {
                    setIsEditing(true)
                  }
                }
              }}
            >
              {displayValue || <span className="text-muted-foreground">{placeholder}</span>}
            </div>
          </TooltipTrigger>
          {!disabled && (
            <TooltipContent side="bottom" align="end" className="text-muted-foreground text-xs">
              Click to edit • Highlight text for rewrite options
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>

      {/* Selection Tooltip - Render in document body to avoid clipping */}
      {(showSelectionTooltip || isExpanded) &&
        onRewriteSelection &&
        ReactDOM.createPortal(
          <div
            ref={tooltipRef}
            className="animate-in fade-in-0 zoom-in-95 fixed z-[9999]"
            style={{
              left: `${tooltipPosition.x}px`,
              top: `${tooltipPosition.y}px`,
              transform: "translateX(-50%)",
              pointerEvents: "auto",
              isolation: "isolate",
              zIndex: 10000, // Ensure it's above everything
              maxWidth: isExpanded ? "320px" : "180px",
            }}
          >
            <div
              className="bg-black text-white shadow-lg"
              style={{
                width: isExpanded ? "320px" : "180px",
                borderRadius: isExpanded ? "16px" : "24px",
                transformOrigin: "top center",
                // Faster, smoother transitions
                transition:
                  "width 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-radius 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
                minHeight: "32px", // Ensure consistent height for pill
                display: "flex",
                flexDirection: "column",
              }}
              onMouseDown={(e) => {
                e.stopPropagation()
              }}
              onClick={(e) => {
                e.stopPropagation()
              }}
            >
              {/* Top row - always visible pill buttons */}
              <div className="flex h-8 items-center justify-center">
                <button
                  onClick={handleRewriteClick}
                  disabled={isProcessing}
                  className={`flex h-8 items-center border-0 px-3 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10 ${
                    isExpanded ? "bg-white/5" : ""
                  }`}
                >
                  <SparklesIcon className="mr-1 h-3 w-3" />
                  Rewrite
                </button>
                <div className="mx-0 h-4 w-px bg-white/20" />
                <button
                  onClick={handleEditAllClick}
                  className="flex h-8 items-center border-0 px-3 text-xs font-medium text-white transition-colors duration-200 hover:bg-white/10"
                >
                  <MessageSquareIcon className="mr-1 h-3 w-3" />
                  Edit all
                </button>
              </div>

              {/* Expanded content - use transform instead of height for smoother animation */}
              {isExpanded && (
                <div
                  className="px-4 pb-4"
                  style={{
                    transform: showExpandedContent ? "translateY(0)" : "translateY(-10px)",
                    opacity: showExpandedContent ? 1 : 0,
                    transition:
                      "opacity 0.15s cubic-bezier(0.4, 0, 0.2, 1) 0.05s, transform 0.15s cubic-bezier(0.4, 0, 0.2, 1) 0.05s",
                    pointerEvents: showExpandedContent ? "auto" : "none",
                  }}
                >
                  <div className="space-y-3 pt-3">
                    <div>
                      <p className="mb-2 text-xs text-white/70">
                        {isEditAllMode ? "Full text:" : "Selected text:"}
                      </p>
                      <p className="max-h-20 overflow-y-auto rounded-lg bg-white/10 px-3 py-2 text-sm text-white/90">
                        {isEditAllMode
                          ? `"${displayValue}"`
                          : `"${selectedText && selectedText.length > 0 ? selectedText : "No text selected"}"`}
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs text-white/70">
                        How would you like to rewrite this text?
                      </label>
                      <input
                        type="text"
                        value={rewritePrompt}
                        onChange={(e) => setRewritePrompt(e.target.value)}
                        placeholder="Make it more professional, casual, shorter..."
                        className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder-white/50 transition-colors focus:border-white/40 focus:outline-none"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !isProcessing) {
                            handleProcessRewrite()
                          } else if (e.key === "Escape") {
                            handleCancelRewrite()
                          }
                        }}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={handleProcessRewrite}
                        disabled={isProcessing}
                        className="flex h-8 flex-1 items-center justify-center rounded-lg bg-white px-4 text-xs font-medium text-black transition-colors duration-200 hover:bg-white/90"
                      >
                        {isProcessing ? (
                          <>
                            <RotateCcwIcon className="mr-1.5 h-3 w-3 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            <SparklesIcon className="mr-1.5 h-3 w-3" />
                            Process
                          </>
                        )}
                      </button>
                      <button
                        onClick={handleCancelRewrite}
                        disabled={isProcessing}
                        className="h-8 rounded-lg px-3 text-xs text-white/70 transition-colors duration-200 hover:bg-white/10 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
