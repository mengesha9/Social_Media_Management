"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAgent } from "@/context/admin/agent-provider"
import { AnimatePresence, motion } from "framer-motion"
import { useState } from "react"
import { ProcessAssign } from "../../curation/curation-actions/process-assign"
import BehaviorTab from "./sections/behavior-tab"
import ContextHeader from "./sections/context-header"
import ProfileTab from "./sections/profile-tab"
import SettingsTab from "./sections/settings-tab"
import StyleTab from "./sections/style-tab"

// Main Component
export default function AgentPageContext({ id }: { id: string }) {
  const { agent, user } = useAgent()
  const [activeTab, setActiveTab] = useState("profile")

  if (!agent) {
    return (
      <motion.div 
        className="space-y-4 p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </motion.div>
    )
  }

  // Show the agent not found message if needed
  if (!agent) {
    console.log(`No agent found for id: ${id}`)
  }

  const tabContent = {
    profile: <ProfileTab agent={agent} />,
    behavior: <BehaviorTab agent={agent} />,
    settings: <SettingsTab agent={agent} />,
    style: <StyleTab agent={agent} />,
    process: <ProcessAssign agent={agent} />,
  }

  return (
    <motion.div 
      className="flex flex-col gap-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <ContextHeader agent={agent} user={user} />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="behavior">Behavior</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="style">Style</TabsTrigger>
          <TabsTrigger value="process">Process Assignment</TabsTrigger>
        </TabsList>

        <div className="mt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              {tabContent[activeTab as keyof typeof tabContent]}
            </motion.div>
          </AnimatePresence>
        </div>
      </Tabs>
    </motion.div>
  )
}
