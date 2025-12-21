"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel, PostVariation, TwitterDMData } from "@squib/db"
import { MailIcon } from "lucide-react"
import { useEffect, useState } from "react"
import FeedItemFooter from "./feed-item-footer"

interface DMApprovalFooterProps {
  action: InferSelectModel<typeof actionsTable> & { data: TwitterDMData }
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}

export default function DMApprovalFooter({
  action,
  isApproveModalOpen,
  setIsApproveModalOpen,
  isRejecting,
  setIsRejecting,
}: DMApprovalFooterProps) {
  const [selectedVariationIndex, setSelectedVariationIndex] = useState<number>(
    action.data.selectedIndex ?? 0,
  )
  const [isEditing, setIsEditing] = useState(false)
  const [editedMessage, setEditedMessage] = useState(action.data.message)

  const variations = action.data.variations || []
  const hasVariations = variations.length > 0

  const currentMessage =
    hasVariations && selectedVariationIndex < variations.length
      ? variations[selectedVariationIndex]?.content || action.data.message
      : action.data.message

  useEffect(() => {
    if (hasVariations && selectedVariationIndex !== (action.data.selectedIndex ?? 0)) {
      updateActionContent(action.id, action.data.message, "dm", selectedVariationIndex, true).catch(
        (error) => {
          toast({
            title: "Error",
            description: error instanceof Error ? error.message : "Failed to update variation",
            variant: "destructive",
          })
        },
      )
    }
  }, [
    selectedVariationIndex,
    action.id,
    hasVariations,
    action.data.selectedIndex,
    action.data.message,
  ])

  const handleSaveEdit = async () => {
    try {
      const { data, error } = await updateActionContent(
        action.id,
        editedMessage,
        "dm",
        selectedVariationIndex,
      )
      if (error || !data) {
        toast({
          title: "Error",
          description: error || "Failed to update DM message",
          variant: "destructive",
        })
        throw new Error(error || "Failed to update DM message")
      }
      toast({
        title: "Message updated",
        description: "The DM message has been updated successfully.",
      })
      setIsEditing(false)
    } catch (error) {
      // Error already handled in toast
    }
  }

  return (
    <div className="space-y-3">
      <div className="border-border bg-muted/50 space-y-2 rounded-lg border p-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <MailIcon className="size-4" />
          Direct Message
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Recipient:</span>
            <span className="font-medium">@{action.data.recipientHandle}</span>
          </div>

          {action.data.listId && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">DM List:</span>
              <Badge variant="outline">List #{action.data.listId.slice(0, 8)}</Badge>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Message:</span>
          {!isEditing && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="h-7 text-xs"
            >
              Edit
            </Button>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-2">
            <textarea
              value={editedMessage}
              onChange={(e) => setEditedMessage(e.target.value)}
              className="bg-background-secondary min-h-[80px] w-full rounded-md border p-2 text-sm break-words whitespace-pre-wrap"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSaveEdit} className="h-7 text-xs">
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setIsEditing(false)
                  setEditedMessage(action.data.message)
                }}
                className="h-7 text-xs"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="bg-background-secondary rounded-md border p-3">
            <p className="text-sm break-words whitespace-pre-wrap">{currentMessage}</p>
          </div>
        )}
      </div>

      {hasVariations && !isEditing && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Select Variation:</label>
          <Select
            value={selectedVariationIndex.toString()}
            onValueChange={(value) => setSelectedVariationIndex(parseInt(value, 10))}
          >
            <SelectTrigger>
              <SelectValue>
                Variation {selectedVariationIndex + 1} of {variations.length}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {variations.map((variation: PostVariation, index: number) => (
                <SelectItem key={index} value={index.toString()}>
                  Variation {index + 1}
                  {variation.thought && (
                    <span className="text-muted-foreground ml-2 text-xs">
                      ({variation.thought.substring(0, 30)}...)
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedVariationIndex < variations.length &&
            variations[selectedVariationIndex]?.thought && (
              <p className="text-muted-foreground text-xs">
                {variations[selectedVariationIndex].thought}
              </p>
            )}
        </div>
      )}

      <FeedItemFooter
        action={action}
        isApproveModalOpen={isApproveModalOpen}
        setIsApproveModalOpen={setIsApproveModalOpen}
        isRejecting={isRejecting}
        setIsRejecting={setIsRejecting}
      />
    </div>
  )
}
