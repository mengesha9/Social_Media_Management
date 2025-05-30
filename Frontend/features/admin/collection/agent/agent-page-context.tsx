"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAgent } from "@/context/admin/agent-provider"
import BehaviorTab from "./sections/behavior-tab"
import ContextHeader from "./sections/context-header"
import ProfileTab from "./sections/profile-tab"
import SettingsTab from "./sections/settings-tab"
import StyleTab from "./sections/style-tab"

// Main Component
export default function AgentPageContext({ id }: { id: string }) {
  const { agent, user } = useAgent()

  if (!agent) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    )
  }

  // Show the agent not found message if needed
  if (!agent) {
    console.log(`No agent found for id: ${id}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <ContextHeader agent={agent} user={user} />

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="behavior">Behavior</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="style">Style</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <ProfileTab agent={agent} />
        </TabsContent>

        <TabsContent value="behavior">
          <BehaviorTab agent={agent} />
        </TabsContent>

        <TabsContent value="settings">
          <SettingsTab agent={agent} />
        </TabsContent>

        <TabsContent value="style">
          <StyleTab agent={agent} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
