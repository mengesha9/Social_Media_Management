"use client"

import React, { useState, useEffect } from "react"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { RedditAgentSettings } from "@squib/db"
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { 
  PlusIcon, 
  XIcon, 
  SearchIcon,
  FilterIcon,
  TrendingUpIcon,
  SparklesIcon,
  ClockIcon,
  AwardIcon,
  HashIcon
} from "lucide-react"
import { toast } from "@/utils/toast"
import updateRedditAgentBehavior from "@/mutations/agent/settings/updateRedditAgentBehavior"
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"

type RedditSortOption = "hot" | "new" | "rising" | "top" | "controversial"

interface RedditSubredditControlsProps {
  className?: string
}

export const RedditSubredditControls: React.FC<RedditSubredditControlsProps> = ({ 
  className = "" 
}) => {
  const { agentData, setAgentData } = useAgentAnalytics()
  const settings = agentData.settings?.settings as RedditAgentSettings
  
  const [targetSubreddits, setTargetSubreddits] = useState<string[]>(
    settings?.targetSubreddits || []
  )
  const [sortBy, setSortBy] = useState<RedditSortOption>(
    (settings as any)?.sortBy || (settings as any)?.preferredSort || "hot"
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [newSubreddit, setNewSubreddit] = useState("")
  const [isUpdating, setIsUpdating] = useState(false)
  const [suggestedSubreddits, setSuggestedSubreddits] = useState<string[]>([])
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false)

  useEffect(() => {
    if (settings.targetSubreddits) {
      setTargetSubreddits(settings.targetSubreddits)
    }
    const savedSort = (settings as any).preferredSort
    if (savedSort) {
      setSortBy(savedSort)
    }
  }, [settings])

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!agentData.id) return
      
      setIsLoadingSuggestions(true)
      try {
        const response = await fetch(`/api/agents/${agentData.id}/suggested-subreddits`)
        if (response.ok) {
          const data = await response.json()
          setSuggestedSubreddits(data.subreddits || [])
        } else {
          setSuggestedSubreddits([
            "AskReddit", "technology", "programming", "entrepreneur", 
            "business", "productivity", "startups", "webdev"
          ])
        }
      } catch (error) {
        setSuggestedSubreddits([
          "AskReddit", "technology", "programming", "entrepreneur", 
          "business", "productivity", "startups", "webdev"
        ])
      } finally {
        setIsLoadingSuggestions(false)
      }
    }

    fetchSuggestions()
  }, [agentData.id])

  const handleAddSubreddit = async (subreddit: string) => {
    const cleanSubreddit = subreddit.replace(/^r\//, "").trim()
    
    if (!cleanSubreddit) {
      toast({
        title: "Invalid subreddit",
        description: "Please enter a valid subreddit name",
        variant: "destructive"
      })
      return
    }

    if (targetSubreddits.includes(cleanSubreddit)) {
      toast({
        title: "Already added",
        description: `r/${cleanSubreddit} is already in your list`,
        variant: "destructive"
      })
      return
    }

    const updatedSubreddits = [...targetSubreddits, cleanSubreddit]
    setTargetSubreddits(updatedSubreddits)
    setNewSubreddit("")
    
    await updateSettings({ targetSubreddits: updatedSubreddits })
  }

  const handleRemoveSubreddit = async (subreddit: string) => {
    const updatedSubreddits = targetSubreddits.filter(s => s !== subreddit)
    setTargetSubreddits(updatedSubreddits)
    
    await updateSettings({ targetSubreddits: updatedSubreddits })
  }

  const handleSortChange = async (newSort: RedditSortOption) => {
    setSortBy(newSort)
    
    await updateSettings({ preferredSort: newSort } as any)
    
    toast({
      title: "Sort updated",
      description: `Now fetching ${newSort} posts from subreddits`
    })
  }

  const updateSettings = async (updates: Partial<RedditAgentSettings>) => {
    setIsUpdating(true)
    
    try {
      const { error } = await updateRedditAgentBehavior(agentData.id, {
        ...settings,
        ...updates
      })
      
      if (error) {
        toast({
          title: "Error",
          description: error,
          variant: "destructive"
        })
      } else {
        setAgentData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings!,
            settings: {
              ...(prev.settings!.settings as RedditAgentSettings),
              ...updates
            }
          }
        }))
        
        toast({
          title: "Settings updated",
          description: "Your Reddit agent settings have been updated"
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update settings",
        variant: "destructive"
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const filteredSuggestedSubreddits = suggestedSubreddits.filter(
    sub => 
      !targetSubreddits.includes(sub) &&
      sub.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center gap-2">
        <Label className="text-xs text-muted-foreground min-w-[60px]">
          Sort by:
        </Label>
        <Select value={sortBy} onValueChange={handleSortChange}>
          <SelectTrigger className="h-8 text-xs flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hot">
              <div className="flex items-center gap-2">
                <TrendingUpIcon className="size-3" />
                <span>Hot</span>
              </div>
            </SelectItem>
            <SelectItem value="new">
              <div className="flex items-center gap-2">
                <SparklesIcon className="size-3" />
                <span>New</span>
              </div>
            </SelectItem>
            <SelectItem value="rising">
              <div className="flex items-center gap-2">
                <ClockIcon className="size-3" />
                <span>Rising</span>
              </div>
            </SelectItem>
            <SelectItem value="top">
              <div className="flex items-center gap-2">
                <AwardIcon className="size-3" />
                <span>Top</span>
              </div>
            </SelectItem>
            <SelectItem value="controversial">
              <div className="flex items-center gap-2">
                <HashIcon className="size-3" />
                <span>Controversial</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">
            Target Subreddits ({targetSubreddits.length})
          </Label>
          
          <Popover>
            <PopoverTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-6 px-2 text-xs"
              >
                <SearchIcon className="size-3 mr-1" />
                Browse
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2">
              <div className="space-y-2">
                <Input
                  placeholder="Search subreddits..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 text-xs"
                />
                <Separator />
                <ScrollArea className="h-48">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground px-1 py-1">
                      {isLoadingSuggestions ? "Loading suggestions..." : "Suggested for You"}
                    </p>
                    {isLoadingSuggestions ? (
                      <div className="flex items-center justify-center py-4">
                        <div className="animate-spin size-4 border-2 border-primary border-t-transparent rounded-full" />
                      </div>
                    ) : filteredSuggestedSubreddits.length === 0 ? (
                      <p className="text-xs text-muted-foreground px-1 py-2">
                        {searchQuery ? "No matching subreddits" : "No suggestions available"}
                      </p>
                    ) : (
                      filteredSuggestedSubreddits.map(sub => (
                        <Button
                          key={sub}
                          variant="ghost"
                          size="sm"
                          className="w-full justify-between h-7 px-2"
                          onClick={() => handleAddSubreddit(sub)}
                        >
                          <span className="text-xs">r/{sub}</span>
                          <PlusIcon className="size-3" />
                        </Button>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        <div className="flex flex-wrap gap-1.5 min-h-[32px] p-2 bg-muted/30 rounded-md">
          {targetSubreddits.length === 0 ? (
            <span className="text-xs text-muted-foreground">
              No subreddits selected
            </span>
          ) : (
            targetSubreddits.map(sub => (
              <Badge 
                key={sub} 
                variant="secondary" 
                className="text-xs pl-2 pr-0.5 py-0.5 gap-1"
              >
                r/{sub}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 hover:bg-transparent"
                  onClick={() => handleRemoveSubreddit(sub)}
                  disabled={isUpdating}
                >
                  <XIcon className="size-3" />
                </Button>
              </Badge>
            ))
          )}
        </div>

        <div className="flex gap-1.5">
          <Input
            placeholder="Add subreddit (e.g., technology)"
            value={newSubreddit}
            onChange={(e) => setNewSubreddit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleAddSubreddit(newSubreddit)
              }
            }}
            className="h-8 text-xs"
            disabled={isUpdating}
          />
          <Button
            size="sm"
            variant="secondary"
            className="h-8 px-3"
            onClick={() => handleAddSubreddit(newSubreddit)}
            disabled={!newSubreddit || isUpdating}
          >
            <PlusIcon className="size-3" />
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between p-2 bg-muted/30 rounded-md">
        <Label className="text-xs">Avoid NSFW Content</Label>
        <Button
          variant="ghost"
          size="sm"
          className={`h-6 px-2 text-xs ${
            settings.avoidNSFW 
              ? "bg-foreground text-background hover:bg-foreground/90" 
              : "hover:bg-muted"
          }`}
          onClick={() => updateSettings({ avoidNSFW: !settings.avoidNSFW })}
          disabled={isUpdating}
        >
          {settings.avoidNSFW ? "On" : "Off"}
        </Button>
      </div>

      <div className="flex items-center justify-between p-2 bg-muted/30 rounded-md">
        <Label className="text-xs">Engagement Level</Label>
        <div className="flex gap-1">
          {(["low", "medium", "high"] as const).map(level => (
            <Button
              key={level}
              variant="ghost"
              size="sm"
              className={`h-6 px-2 text-xs capitalize ${
                settings.engagementLevel === level 
                  ? "bg-foreground text-background hover:bg-foreground/90" 
                  : "hover:bg-muted"
              }`}
              onClick={() => updateSettings({ engagementLevel: level })}
              disabled={isUpdating}
            >
              {level}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}

