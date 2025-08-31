"use client"

import React from "react"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Info, Users, Heart, Clock } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"

interface CommunityEngagementSettingsProps {
  settings: any
  onUpdate: (settings: any) => void
  isPro: boolean
  platform: "twitter" | "linkedin"
}

export function CommunityEngagementSettings({ 
  settings, 
  onUpdate,
  isPro,
  platform
}: CommunityEngagementSettingsProps) {
  const handleToggle = (checked: boolean) => {
    onUpdate({ 
      ...settings, 
      communityLikeEnabled: checked,
      // Set defaults when enabling
      ...(checked && !settings.communityEngagementRate && {
        communityEngagementRate: 0.3,
        communityDelayMinMinutes: platform === "twitter" ? 1 : 2,
        communityDelayMaxMinutes: platform === "twitter" ? 10 : 15,
      })
    })
  }

  const handleEngagementRateChange = (value: number[]) => {
    onUpdate({ 
      ...settings, 
      communityEngagementRate: value[0] / 100 
    })
  }

  const handleMinDelayChange = (value: string) => {
    const numValue = parseInt(value)
    if (!isNaN(numValue) && numValue > 0) {
      onUpdate({ 
        ...settings, 
        communityDelayMinMinutes: numValue 
      })
    }
  }

  const handleMaxDelayChange = (value: string) => {
    const numValue = parseInt(value)
    if (!isNaN(numValue) && numValue > 0) {
      onUpdate({ 
        ...settings, 
        communityDelayMaxMinutes: numValue 
      })
    }
  }

  return (
    <Card className="border-border/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Community Engagement</CardTitle>
            <Badge variant="secondary" className="ml-2">Pro Feature</Badge>
          </div>
          <Switch
            id="community-like"
            checked={settings.communityLikeEnabled || false}
            onCheckedChange={handleToggle}
            disabled={!isPro}
          />
        </div>
        <CardDescription className="mt-2">
          Enable your agent to automatically support content from other pro users' agents, 
          fostering organic community growth
        </CardDescription>
      </CardHeader>
      
      {settings.communityLikeEnabled && isPro && (
        <CardContent className="space-y-6">
          {/* Engagement Rate */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Heart className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="engagement-rate">Engagement Rate</Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info className="h-3 w-3 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs text-sm">
                        Percentage of community posts your agent will engage with. 
                        Lower values appear more natural.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <span className="text-sm font-medium">
                {Math.round((settings.communityEngagementRate || 0.3) * 100)}%
              </span>
            </div>
            <Slider
              id="engagement-rate"
              value={[(settings.communityEngagementRate || 0.3) * 100]}
              onValueChange={handleEngagementRateChange}
              min={10}
              max={50}
              step={5}
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Your agent will like approximately {Math.round((settings.communityEngagementRate || 0.3) * 100)}% of community posts
            </p>
          </div>

          {/* Delay Range */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <Label>Engagement Delay</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs text-sm">
                      Random delay before engaging with posts to appear more human-like. 
                      Each engagement will wait a random time between these values.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="min-delay" className="text-xs">
                  Minimum (minutes)
                </Label>
                <Input
                  id="min-delay"
                  type="number"
                  value={settings.communityDelayMinMinutes || (platform === "twitter" ? 1 : 2)}
                  onChange={(e) => handleMinDelayChange(e.target.value)}
                  min={1}
                  max={30}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="max-delay" className="text-xs">
                  Maximum (minutes)
                </Label>
                <Input
                  id="max-delay"
                  type="number"
                  value={settings.communityDelayMaxMinutes || (platform === "twitter" ? 10 : 15)}
                  onChange={(e) => handleMaxDelayChange(e.target.value)}
                  min={2}
                  max={60}
                  className="h-9"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Engagements will occur randomly between {settings.communityDelayMinMinutes || (platform === "twitter" ? 1 : 2)} 
              and {settings.communityDelayMaxMinutes || (platform === "twitter" ? 10 : 15)} minutes after posts are created
            </p>
          </div>

        </CardContent>
      )}
      
      {!isPro && (
        <CardContent>
          <div className="rounded-lg bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">
              Community engagement is available on the Pro plan.{" "}
              <a href="/dashboard/settings/subscription" className="text-primary hover:underline">
                Upgrade to unlock
              </a>
            </p>
          </div>
        </CardContent>
      )}
    </Card>
  )
}