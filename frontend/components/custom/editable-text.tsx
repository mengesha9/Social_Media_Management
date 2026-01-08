import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { processTextContent } from "@/utils/text"
import { cn } from "@/utils/ui/utils"
import React, { useEffect, useRef, useState } from "react"

interface EditableTextProps {
  value: string
  onSave: (newValue: string) => Promise<void>
  className?: string
  placeholder?: string
  multiline?: boolean
  disabled?: boolean
}

export function EditableText({
  value,
  onSave,
  className,
  placeholder = "Click to edit...",
  multiline = true,
  disabled = false,
}: EditableTextProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const [displayValue, setDisplayValue] = useState(value)
  const [isSaving, setIsSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const divRef = useRef<HTMLDivElement>(null)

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

  const handleSave = async () => {
    if (editValue.trim() === value.trim()) {
      setIsEditing(false)
      return
    }

    setIsSaving(true)
    try {
      await onSave(editValue.trim())
      setDisplayValue(editValue.trim()) // Update display value immediately
      setIsEditing(false)
    } catch (error) {
      // Reset to original value on error
      setEditValue(value)
      setDisplayValue(value)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditValue(value)
    setIsEditing(false)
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
    // Sanitize input by limiting length
    const maxLength = 5000 // Adjust based on your needs
    const sanitizedValue = e.target.value.slice(0, maxLength)
    setEditValue(sanitizedValue)
    // Auto-resize textarea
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
    <TooltipProvider>
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <div
            ref={divRef}
            onClick={() => !disabled && setIsEditing(true)}
            className={cn(
              "hover:bg-muted/50 rounded-md px-3 py-2 transition-colors",
              disabled ? "cursor-not-allowed opacity-50" : "cursor-text",
              className,
            )}
            role="button"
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
            {displayValue ? (
              processTextContent(displayValue)
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )}
          </div>
        </TooltipTrigger>
        {!disabled && (
          <TooltipContent side="bottom" align="end" className="text-muted-foreground text-xs">
            Click to edit
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  )
}
