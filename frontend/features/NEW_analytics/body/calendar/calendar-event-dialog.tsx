"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { format } from "date-fns"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { trackContentInteraction } from "@/lib/posthog-product-events"
import { useRouter } from "next/navigation"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { ChevronDownIcon, ImageIcon, XIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface CalendarEventDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: Date | null
  agentId: string
}

export default function CalendarEventDialog({
  isOpen,
  onOpenChange,
  selectedDate,
  agentId,
}: CalendarEventDialogProps) {
  const router = useRouter()
  const { actions } = useAgentAnalytics()
  const [content, setContent] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showRecentActions, setShowRecentActions] = useState(true)
  const [selectedAction, setSelectedAction] = useState<any>(null)
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)
  const [selectedTime, setSelectedTime] = useState("")
  
  // Update time when selectedDate changes
  useEffect(() => {
    if (selectedDate) {
      setSelectedTime(format(selectedDate, "HH:mm"))
    }
  }, [selectedDate])
  
  // Get recent actions (only pending ones with content)
  const recentActions = actions.filter(action => {
    if (action.status !== "pending") return false
    const data = action.data as any
    return data?.content || data?.content?.text
  }).slice(0, 10)
  
  const getActionContent = (action: any): string => {
    const data = action.data as any
    if (data?.content) {
      return typeof data.content === "string" ? data.content : data.content.text || ""
    }
    return ""
  }
  
  const handleActionSelect = (action: any) => {
    setSelectedAction(action)
    setContent(getActionContent(action))
  }
  
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    // For now, just convert to base64 for preview
    const reader = new FileReader()
    reader.onloadend = () => {
      setUploadedImage(reader.result as string)
    }
    reader.readAsDataURL(file)
  }
  
  const handleCreateEvent = async () => {
    if (!selectedDate || !content.trim()) return
    
    // Combine date and time
    const [hours, minutes] = selectedTime.split(":").map(Number)
    const scheduledDate = new Date(selectedDate)
    scheduledDate.setHours(hours, minutes, 0, 0)
    
    setIsLoading(true)
    
    try {
      let res: Response
      
      if (selectedAction && showRecentActions) {
        // Schedule existing action using approve endpoint
        const { AGENT_ACTION_APPROVE_URL } = await import("@/constants/api")
        res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(selectedAction.id), {
          method: "POST",
          body: JSON.stringify({
            time: scheduledDate.toISOString(),
          }),
        })
        
        trackContentInteraction("approved", "post", agentId)
      } else {
        // Create a new one-off post action
        res = await fetchWithAuthClient("/api/actions/create-one-off", {
          method: "POST",
          body: JSON.stringify({
            agentId,
            content,
            scheduledAt: scheduledDate.toISOString(),
          }),
        })
        
        trackContentInteraction("approved", "post", agentId)
      }
      
      if (!res.ok) {
        throw new Error("Failed to schedule post")
      }
      
      toast({
        title: "Post scheduled",
        description: `Your post has been scheduled for ${format(scheduledDate, "PPP 'at' h:mm a")}`,
      })
      
      // Reset form
      setContent("")
      setSelectedAction(null)
      setUploadedImage(null)
      onOpenChange(false)
      
      // Refresh to show new event
      router.refresh()
    } catch (error) {
      toast({
        title: "Failed to schedule post",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }
  
  if (!selectedDate) return null
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        setContent("")
        setSelectedAction(null)
        setUploadedImage(null)
      }
      onOpenChange(open)
    }}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Schedule New Post</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Date & Time</Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  type="text"
                  value={format(selectedDate, "PPP")}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div className="w-32">
                <Input
                  type="time"
                  value={selectedTime}
                  onChange={(e) => setSelectedTime(e.target.value)}
                />
              </div>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="recent-actions-toggle">Recent Actions</Label>
              <Switch
                id="recent-actions-toggle"
                checked={showRecentActions}
                onCheckedChange={setShowRecentActions}
              />
            </div>
          </div>
          
          {showRecentActions ? (
            <div className="space-y-2">
              <Label>Select Recent Action</Label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="w-full justify-between text-left font-normal">
                    <span className="truncate">
                      {selectedAction ? 
                        (getActionContent(selectedAction).length > 50 ? 
                          getActionContent(selectedAction).substring(0, 50) + "..." : 
                          getActionContent(selectedAction)) 
                        : "Choose a recent action..."}
                    </span>
                    <ChevronDownIcon className="h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-[400px] max-h-[300px] overflow-y-auto">
                  {recentActions.length === 0 ? (
                    <div className="p-2 text-sm text-muted-foreground">No recent actions available</div>
                  ) : (
                    recentActions.map((action) => {
                      const content = getActionContent(action)
                      const truncatedContent = content.length > 60 ? content.substring(0, 60) + "..." : content
                      return (
                        <DropdownMenuItem
                          key={action.id}
                          onClick={() => handleActionSelect(action)}
                          className="cursor-pointer"
                        >
                          <div className="flex flex-col gap-1 w-full">
                            <span className="text-sm">{truncatedContent}</span>
                            <span className="text-xs text-muted-foreground">
                              {format(action.createdAt, "MMM d, h:mm a")}
                            </span>
                          </div>
                        </DropdownMenuItem>
                      )
                    })
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              
              {selectedAction && (
                <div className="rounded-md border p-3 space-y-2 bg-muted/50">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground font-medium">Selected Action:</p>
                    <p className="text-sm break-words">{content}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSelectedAction(null)
                      setContent("")
                    }}
                  >
                    Clear selection
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="content">Post Content</Label>
                <Textarea
                  id="content"
                  placeholder="What do you want to post?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[120px] resize-none"
                  maxLength={280}
                />
                <p className="text-xs text-muted-foreground text-right">
                  {content.length}/280
                </p>
              </div>
              
              <div className="space-y-2">
                <Label>Image</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="image-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="cursor-pointer"
                    onClick={() => document.getElementById('image-upload')?.click()}
                  >
                    <ImageIcon className="h-4 w-4 mr-2" />
                    Upload Image
                  </Button>
                  
                  {uploadedImage && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setUploadedImage(null)}
                    >
                      <XIcon className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                
                {uploadedImage && (
                  <div className="mt-2">
                    <img
                      src={uploadedImage}
                      alt="Upload preview"
                      className="rounded-md border max-h-[200px] object-contain"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setContent("")
              setSelectedAction(null)
              setUploadedImage(null)
              onOpenChange(false)
            }}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleCreateEvent}
            loading={isLoading}
            disabled={!content.trim()}
          >
            Schedule Post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}