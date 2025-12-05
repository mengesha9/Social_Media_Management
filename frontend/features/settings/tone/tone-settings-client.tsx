"use client"

import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Settings2, Sparkles, TrendingUp } from "lucide-react"
import Link from "next/link"
import ToneAnalyticsDashboard from "./tone-analytics-dashboard"
import ToneAutoLearningSettings from "./tone-auto-learning-settings"
import TonePresetsSettings from "./tone-presets-settings"

export default function ToneSettingsClient({
  agentId,
  agentName,
}: {
  agentId: string
  agentName: string
}) {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <Link href={`/dashboard/agents/${agentId}/analytics`}>
          <Button variant="ghost" size="sm" className="mb-4 gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Agent
          </Button>
        </Link>
        <h1 className="mb-2 text-3xl font-bold">Tone Variants</h1>
        <p className="text-muted-foreground">
          Manage tone profiles and track performance for{" "}
          <span className="font-medium">{agentName}</span>
        </p>
      </div>

      <Tabs defaultValue="presets" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="presets" className="gap-2">
            <Settings2 className="h-4 w-4" />
            Presets
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2">
            <TrendingUp className="h-4 w-4" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="learning" className="gap-2">
            <Sparkles className="h-4 w-4" />
            Auto-Learning
          </TabsTrigger>
        </TabsList>

        <TabsContent value="presets" className="space-y-6">
          <TonePresetsSettings agentId={agentId} />
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <ToneAnalyticsDashboard agentId={agentId} />
        </TabsContent>

        <TabsContent value="learning" className="space-y-6">
          <ToneAutoLearningSettings agentId={agentId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
