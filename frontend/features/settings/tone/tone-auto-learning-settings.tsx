"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { applyToneRecommendations } from "@/mutations/agent/tone/applyToneRecommendations"
import { toast } from "@/utils/toast"
import { Info, Loader2, Sparkles, TrendingUp, Zap } from "lucide-react"
import { useState } from "react"

export default function ToneAutoLearningSettings({ agentId }: { agentId: string }) {
  const [autoLearningEnabled, setAutoLearningEnabled] = useState(false)
  const [isApplying, setIsApplying] = useState(false)

  const handleApplyRecommendations = async () => {
    setIsApplying(true)
    try {
      const { error } = await applyToneRecommendations(agentId)

      if (error) {
        throw new Error(error)
      }

      toast({
        title: "Success",
        description: "Tone weights updated based on performance data",
      })
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to apply tone recommendations",
        variant: "destructive",
      })
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-1 text-lg font-semibold">Auto-Learning System</h3>
        <p className="text-muted-foreground text-sm">
          Automatically adjust tone weights based on user selection patterns and engagement metrics
        </p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          The auto-learning system analyzes which tone variants you select most often and which ones
          get the best engagement. It uses this data to recommend optimal tone distributions.
        </AlertDescription>
      </Alert>

      <Card className="p-6">
        <div className="mb-6 flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Label htmlFor="auto-learning">Enable Auto-Learning</Label>
              <Badge variant="outline" className="gap-1">
                <Sparkles className="h-3 w-3" />
                Beta
              </Badge>
            </div>
            <p className="text-muted-foreground text-sm">
              Automatically update tone weights based on performance
            </p>
          </div>
          <Switch
            id="auto-learning"
            checked={autoLearningEnabled}
            onCheckedChange={setAutoLearningEnabled}
          />
        </div>

        <Separator className="my-6" />

        <div className="space-y-4">
          <div>
            <h4 className="mb-2 text-sm font-semibold">How It Works</h4>
            <ul className="text-muted-foreground space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-4 w-4 flex-shrink-0 text-yellow-500" />
                <span>
                  Tracks which tone variants you select when reviewing posts (selection rate)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <TrendingUp className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-500" />
                <span>
                  Monitors engagement metrics (likes, comments, shares) for published variants
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-500" />
                <span>
                  Calculates performance scores combining both selection rate (60%) and engagement
                  (40%)
                </span>
              </li>
            </ul>
          </div>

          <Separator />

          <div>
            <h4 className="mb-2 text-sm font-semibold">Requirements</h4>
            <ul className="text-muted-foreground space-y-1 text-sm">
              <li>• Minimum 10 tone variants generated</li>
              <li>• At least 7 days of data for weekly analysis</li>
              <li>• Mix of selected and published variants for accurate scoring</li>
            </ul>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="space-y-4">
          <div>
            <h4 className="mb-1 text-sm font-semibold">Manual Application</h4>
            <p className="text-muted-foreground text-sm">
              Apply recommended tone weights based on current performance data
            </p>
          </div>
          <Button onClick={handleApplyRecommendations} disabled={isApplying} className="gap-2">
            {isApplying && <Loader2 className="h-4 w-4 animate-spin" />}
            Apply Recommended Weights
          </Button>
          <p className="text-muted-foreground text-xs">
            This will update your character's tone weights based on the recommendations shown in the
            Analytics tab. This change is reversible by editing tone presets.
          </p>
        </div>
      </Card>
    </div>
  )
}
