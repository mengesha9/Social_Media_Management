import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { ActivityIcon, CalendarIcon, SettingsIcon, TwitterIcon } from "lucide-react"
import KeyValueSettingsCard from "../ui/key-value-settings-card"
import SimpleSettingsCard from "../ui/simple-settings-card"

export default function SettingsTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const dailyLimitsItems = [
    { label: "Max Posts", value: agent.settings?.MAX_POSTS_PER_DAY || 0 },
    { label: "Max Quotes", value: agent.settings?.MAX_QUOTES_PER_DAY || 0 },
    { label: "Max Likes", value: agent.settings?.MAX_LIKES_PER_DAY || 0 },
    { label: "Max Reposts", value: agent.settings?.MAX_REPOSTS_PER_DAY || 0 },
    { label: "Max Replies", value: agent.settings?.MAX_REPLIES_PER_DAY || 0 },
  ]

  const behaviorSettingsItems = [
    { label: "Post", value: agent.settings?.POST_BEHAVIOR || "Not set" },
    { label: "Quote", value: agent.settings?.QUOTE_BEHAVIOR || "Not set" },
    { label: "Like", value: agent.settings?.LIKE_BEHAVIOR || "Not set" },
    { label: "Repost", value: agent.settings?.REPOST_BEHAVIOR || "Not set" },
    { label: "Reply", value: agent.settings?.REPLY_BEHAVIOR || "Not set" },
  ]

  return (
    <div className="space-y-4">
      <motion.div 
        className="grid gap-4 md:grid-cols-2"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: {
              staggerChildren: 0.15
            }
          }
        }}
      >
        <SimpleSettingsCard title="Model Settings" icon={SettingsIcon}>
          <p>Model: {agent.settings?.model || "Not specified"}</p>
        </SimpleSettingsCard>

        <SimpleSettingsCard title="Twitter Settings" icon={TwitterIcon}>
          <div className="space-y-1">
            <motion.p
              initial={{ x: -10, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Username: {agent.settings?.TWITTER_USERNAME || "Not set"}
            </motion.p>
            <motion.p
              initial={{ x: -10, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.35 }}
            >
              Post Interval: {(agent.settings as any)?.TWITTER_POST_INTERVAL_MIN || 0}{" "}
              - {(agent.settings as any)?.TWITTER_POST_INTERVAL_MAX || 0} seconds
            </motion.p>
          </div>
        </SimpleSettingsCard>

        <KeyValueSettingsCard 
          title="Daily Limits"
          icon={CalendarIcon}
          items={dailyLimitsItems}
        />

        <KeyValueSettingsCard 
          title="Behavior Settings"
          icon={ActivityIcon}
          items={behaviorSettingsItems}
        />
      </motion.div>
    </div>
  )
}
