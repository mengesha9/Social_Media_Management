import React, { useState, useRef, useEffect } from "react"
import { cn } from "@/utils/ui/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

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
  disabled = false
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
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.select()
      // Auto-resize textarea to fit content
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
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
      console.error("Failed to save:", error)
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
    e.target.style.height = 'auto'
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
            "w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm transition-all focus:outline-none focus:ring-1 focus:ring-ring focus:ring-offset-0 focus:border-ring disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          disabled={isSaving}
          rows={1}
          style={{ minHeight: '2.5rem' }}
        />
        {isSaving && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 rounded-md">
            <span className="text-sm text-muted-foreground">Saving...</span>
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
              "cursor-text rounded-md px-3 py-2 transition-colors hover:bg-muted/50",
              disabled && "cursor-not-allowed opacity-50",
              className
            )}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                !disabled && setIsEditing(true)
              }
            }}
          >
            {displayValue || <span className="text-muted-foreground">{placeholder}</span>}
          </div>
        </TooltipTrigger>
        {!disabled && (
          <TooltipContent 
            side="bottom" 
            align="end" 
            className="text-xs bg-background/95 backdrop-blur-sm border-border text-muted-foreground"
          >
            Click to edit
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  )
}