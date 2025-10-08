import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { AGENT_ACTION_APPROVE_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel } from "@squib/db"
import { AlertCircle, RefreshCw, X } from "lucide-react"
import { useState } from "react"
import updateRedditAgentBehavior from "@/mutations/agent/settings/updateRedditAgentBehavior"

export function FeedItemRedditFailed({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { setActions, agentData, setAgentData } = useAgentAnalytics()
  const actionData = action.data as any
  const errorCode = actionData?.errorCode
  const errorMessage = actionData?.errorMessage || "This action failed to execute."
  const availableFlairs = actionData?.availableFlairs || []
  const suggestedLinks = actionData?.suggestedLinks || []
  const subreddit = actionData?.subreddit
  
  // Debug: Log the action data to console
  console.log('[FeedItemRedditFailed] Action data:', {
    errorCode,
    errorMessage,
    availableFlairs,
    suggestedLinks,
    subreddit,
    fullActionData: actionData,
  })
  
  const [isRetrying, setIsRetrying] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const [selectedFlairId, setSelectedFlairId] = useState<string>("")
  const [selectedFlairText, setSelectedFlairText] = useState<string>("")
  const [url, setUrl] = useState<string>(actionData?.url || "")
  const [selectedSuggestedLink, setSelectedSuggestedLink] = useState<string>("")

  const needsFlair = errorCode === "FLAIR_REQUIRED"
  const needsLink = errorCode === "LINK_REQUIRED"
  const cannotFetchFlairs = needsFlair && availableFlairs.length === 0

  const handleDismiss = async () => {
    // Simply remove the failed action from the UI
    setActions((prev) => prev.filter((a) => a.id !== action.id))
    
    toast({
      title: "Action Dismissed",
      description: "The failed action has been removed.",
    })
  }

  const handleRetry = async () => {
    // Validate inputs
    if (needsFlair && !selectedFlairId && !selectedFlairText) {
      toast({
        title: "Flair Required",
        description: "Please select a flair before retrying.",
        variant: "destructive",
      })
      return
    }

    if (needsLink && !url.trim()) {
      toast({
        title: "URL Required",
        description: "Please select or add a URL before retrying.",
        variant: "destructive",
      })
      return
    }

    setIsRetrying(true)

    try {
      // For link-required errors, use special retry endpoint that generates title from article
      if (needsLink) {
        const retryRes = await fetchWithAuthClient(`/api/actions/${action.id}/retry`, {
          method: "POST",
          body: JSON.stringify({
            url: url.trim(),
            flairId: selectedFlairId || undefined,
            flairText: selectedFlairText || undefined,
          }),
        })

        if (!retryRes.ok) {
          const errorText = await retryRes.text()
          throw new Error(errorText || "Failed to retry with link")
        }

        const retryData = await retryRes.json()
        
        // Update UI with new action data (includes generated title and proper post type)
        setActions((prev) =>
          prev.map((a) =>
            a.id === action.id ? retryData.action : a
          )
        )

        toast({
          title: "Post Updated",
          description: "Title generated from article. Approving now...",
        })

        // Small delay to show the updated content in UI
        await new Promise(resolve => setTimeout(resolve, 500))

        // Now approve the updated action
        const approveRes = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(action.id), {
          method: "POST",
        })

        if (!approveRes.ok) {
          throw new Error("Failed to approve updated action")
        }

        toast({
          title: "Success",
          description: "Post approved and will be published shortly.",
        })

        return
      }

      // For flair-only errors, proceed with original logic
      const updatedData = {
        ...actionData,
        flairId: selectedFlairId,
        flairText: selectedFlairText,
        // Remove error metadata
        errorCode: undefined,
        errorMessage: undefined,
        availableFlairs: undefined,
        requiresUserInput: undefined,
      }

      // Update the action to pending with new data
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id
            ? { ...a, status: "pending" as const, data: updatedData }
            : a
        )
      )

      // Then approve it (which will retry posting)
      const res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(action.id), {
        method: "POST",
        body: JSON.stringify({
          flairId: selectedFlairId || undefined,
          flairText: selectedFlairText || undefined,
        }),
      })

      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(errorText || "Failed to retry action")
      }

      toast({
        title: "Retrying",
        description: "The action is being retried with your updates.",
      })
    } catch (error) {
      // Revert on error
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id ? { ...a, status: "failed" as const, data: actionData } : a
        )
      )

      toast({
        title: "Retry Failed",
        description: error instanceof Error ? error.message : "Failed to retry action",
        variant: "destructive",
      })
    } finally {
      setIsRetrying(false)
    }
  }

  const handleRemoveSubreddit = async () => {
    if (!subreddit) {
      toast({
        title: "Error",
        description: "Could not identify subreddit to remove.",
        variant: "destructive",
      })
      return
    }

    setIsRemoving(true)

    try {
      // Get current agent settings - settings is the agentSettingsTable row, settings.settings is the actual JSON
      const settingsRow = agentData.settings
      if (!settingsRow) {
        throw new Error("Agent settings not found")
      }
      
      const agentSettings = settingsRow.settings as any
      const currentSubreddits = agentSettings?.targetSubreddits || []
      
      if (currentSubreddits.length === 0) {
        toast({
          title: "No Target Subreddits",
          description: "Your agent doesn't have any target subreddits configured.",
          variant: "destructive",
        })
        return
      }
      
      // Remove the problematic subreddit (case-insensitive)
      const updatedSubreddits = currentSubreddits.filter(
        (sub: string) => sub.toLowerCase() !== subreddit.toLowerCase()
      )

      if (updatedSubreddits.length === currentSubreddits.length) {
        toast({
          title: "Subreddit Not Found",
          description: `r/${subreddit} is not in your target subreddits.`,
          variant: "destructive",
        })
        return
      }

      // Warn if removing the last subreddit
      if (updatedSubreddits.length === 0) {
        toast({
          title: "Warning",
          description: "Removing this subreddit will leave you with no target subreddits. Your agent won't be able to post until you add more subreddits in settings.",
          variant: "default",
        })
      }

      // Update the agent settings
      const result = await updateRedditAgentBehavior(agentData.id, {
        targetSubreddits: updatedSubreddits,
      } as any)

      if (result?.error) {
        throw new Error(result.error)
      }

      // Update local agentData state to reflect the change
      setAgentData((prev) => {
        if (!prev.settings) return prev
        
        return {
          ...prev,
          settings: {
            ...prev.settings,
            settings: {
              ...prev.settings.settings,
              targetSubreddits: updatedSubreddits,
            },
          },
        }
      })

      // Mark the action as rejected since we can't post to this subreddit
      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id
            ? { ...a, status: "rejected" as const, rejectionReason: `Removed r/${subreddit} from target subreddits` }
            : a
        )
      )

      toast({
        title: "Subreddit Removed",
        description: `r/${subreddit} has been removed from your target subreddits. ${updatedSubreddits.length > 0 ? `You now have ${updatedSubreddits.length} target subreddit${updatedSubreddits.length === 1 ? '' : 's'}.` : 'You have no target subreddits left.'}`,
      })
    } catch (error) {
      toast({
        title: "Failed to Remove Subreddit",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      })
    } finally {
      setIsRemoving(false)
    }
  }

  return (
    <div className="border-destructive/30 bg-destructive/10 rounded-md border p-4 space-y-3">
      <div className="flex items-start gap-2">
        <AlertCircle className="text-destructive h-4 w-4 mt-0.5 flex-shrink-0" />
        <div className="flex-grow">
          <p className="text-destructive text-xs font-medium mb-1">Post Failed</p>
          <p className="text-destructive/80 text-xs">{errorMessage}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
          className="h-6 w-6 p-0 hover:bg-destructive/20 -mt-1"
          title="Dismiss this action"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Flair Selector */}
      {needsFlair && availableFlairs.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="flair-select" className="text-xs text-foreground">
            Select Post Flair
          </Label>
          <Select
            value={selectedFlairId || selectedFlairText}
            onValueChange={(value) => {
              const flair = availableFlairs.find(
                (f: any) => f.id === value || f.text === value
              )
              if (flair) {
                setSelectedFlairId(flair.id || "")
                setSelectedFlairText(flair.text || "")
              }
            }}
          >
            <SelectTrigger id="flair-select" className="bg-background">
              <SelectValue placeholder="Choose a flair..." />
            </SelectTrigger>
            <SelectContent>
              {availableFlairs.map((flair: any, index: number) => (
                <SelectItem key={flair.id || flair.text || index} value={flair.id || flair.text}>
                  {flair.text || flair.id}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* URL Input */}
      {needsLink && (
        <div className="space-y-3">
          {/* Suggested Links */}
          {suggestedLinks.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-foreground font-medium">
                Recommended Articles (based on your industry & expertise)
              </Label>
              <p className="text-xs text-muted-foreground">
                Select an article to post. The title will be automatically generated to match the article.
              </p>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {suggestedLinks.map((link: any, index: number) => (
                  <button
                    key={index}
                    onClick={() => {
                      setUrl(link.url)
                      setSelectedSuggestedLink(link.url)
                    }}
                    className={`w-full text-left p-3 rounded-md border transition-colors ${
                      selectedSuggestedLink === link.url
                        ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                        : "border-border hover:border-primary/50 bg-background hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium line-clamp-2 mb-1.5 leading-relaxed">
                          {link.title}
                        </p>
                        {link.summary && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mb-1.5 leading-relaxed">
                            {link.summary}
                          </p>
                        )}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="truncate font-medium">{link.domain}</span>
                          {link.publishedAt && (() => {
                            try {
                              const date = new Date(link.publishedAt)
                              if (!isNaN(date.getTime())) {
                                return (
                                  <>
                                    <span>•</span>
                                    <span>{date.toLocaleDateString()}</span>
                                  </>
                                )
                              }
                            } catch {
                              // Invalid date, skip rendering
                            }
                            return null
                          })()}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {/* Manual URL Input */}
          <div className="space-y-2">
            <Label htmlFor="url-input" className="text-xs text-foreground">
              {suggestedLinks.length > 0 ? "Or paste your own article link" : "Article URL"}
            </Label>
            <Input
              id="url-input"
              type="url"
              placeholder="https://example.com/article"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setSelectedSuggestedLink("")
              }}
              className="bg-background"
            />
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-between items-center gap-2">
        {/* Left side: Cancel or Remove Subreddit */}
        {cannotFetchFlairs && subreddit ? (
          <Button
            variant="ghost"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            size="sm"
            onClick={handleRemoveSubreddit}
            loading={isRemoving}
          >
            <X className="h-3 w-3 mr-1" />
            Remove r/{subreddit}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="hover:bg-muted"
          >
            Cancel
          </Button>
        )}

        {/* Right side: Retry Button */}
        <Button
          variant="outline"
          className="border-destructive/30 hover:bg-destructive/20"
          size="sm"
          onClick={handleRetry}
          loading={isRetrying}
          disabled={cannotFetchFlairs}
        >
          <RefreshCw className="h-3 w-3 mr-1" />
          Retry Post
        </Button>
      </div>
    </div>
  )
}

