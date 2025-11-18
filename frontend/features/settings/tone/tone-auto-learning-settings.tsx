"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Sparkles, Info, Zap, TrendingUp } from "lucide-react"
import { toast } from "@/utils/toast"
import { applyToneRecommendations } from "@/mutations/agent/tone/applyToneRecommendations"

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
        description: error instanceof Error ? error.message : "Failed to apply tone recommendations",
        variant: "destructive",
      })
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Auto-Learning System</h3>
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
        <div className="flex items-start justify-between mb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Label htmlFor="auto-learning">Enable Auto-Learning</Label>
              <Badge variant="outline" className="gap-1">
                <Sparkles className="h-3 w-3" />
                Beta
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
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
            <h4 className="text-sm font-semibold mb-2">How It Works</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <Zap className="h-4 w-4 mt-0.5 flex-shrink-0 text-yellow-500" />
                <span>
                  Tracks which tone variants you select when reviewing posts (selection rate)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <TrendingUp className="h-4 w-4 mt-0.5 flex-shrink-0 text-green-500" />
                <span>
                  Monitors engagement metrics (likes, comments, shares) for published variants
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="h-4 w-4 mt-0.5 flex-shrink-0 text-blue-500" />
                <span>
                  Calculates performance scores combining both selection rate (60%) and engagement (40%)
                </span>
              </li>
            </ul>
          </div>

          <Separator />

          <div>
            <h4 className="text-sm font-semibold mb-2">Requirements</h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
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
            <h4 className="text-sm font-semibold mb-1">Manual Application</h4>
            <p className="text-sm text-muted-foreground">
              Apply recommended tone weights based on current performance data
            </p>
          </div>
          <Button
            onClick={handleApplyRecommendations}
            disabled={isApplying}
            className="gap-2"
          >
            {isApplying && <Loader2 className="h-4 w-4 animate-spin" />}
            Apply Recommended Weights
          </Button>
          <p className="text-xs text-muted-foreground">
            This will update your character's tone weights based on the recommendations shown in the
            Analytics tab. This change is reversible by editing tone presets.
          </p>
        </div>
      </Card>
    </div>
  )
}


