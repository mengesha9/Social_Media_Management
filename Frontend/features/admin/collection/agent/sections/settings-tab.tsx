import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { ActivityIcon, CalendarIcon, SettingsIcon, TwitterIcon } from "lucide-react"

export default function SettingsTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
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
        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <SettingsIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Model Settings</p>
            </div>
          </div>
          <div>
            <motion.div 
              className="text-muted-foreground text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <p>Model: {agent.settings?.model || "Not specified"}</p>
            </motion.div>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <TwitterIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Twitter Settings</p>
            </div>
          </div>
          <div>
            <motion.div 
              className="text-muted-foreground space-y-1 text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <motion.p
                initial={{ x: -10, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                whileHover={{ color: "rgb(100 116 139)" }}
              >
                Username: {agent.settings?.TWITTER_USERNAME || "Not set"}
              </motion.p>
              <motion.p
                initial={{ x: -10, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.35 }}
                whileHover={{ color: "rgb(100 116 139)" }}
              >
                Post Interval: {agent.settings?.TWITTER_POST_INTERVAL_MIN || 0}{" "}
                - {agent.settings?.TWITTER_POST_INTERVAL_MAX || 0} seconds
              </motion.p>
            </motion.div>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Daily Limits</p>
            </div>
          </div>
          <div>
            <motion.div 
              className="text-muted-foreground space-y-1 text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              {[
                { label: "Max Posts", value: agent.settings?.MAX_POSTS_PER_DAY || 0 },
                { label: "Max Quotes", value: agent.settings?.MAX_QUOTES_PER_DAY || 0 },
                { label: "Max Likes", value: agent.settings?.MAX_LIKES_PER_DAY || 0 },
                { label: "Max Reposts", value: agent.settings?.MAX_REPOSTS_PER_DAY || 0 },
                { label: "Max Replies", value: agent.settings?.MAX_REPLIES_PER_DAY || 0 },
              ].map((item, index) => (
                <motion.p
                  key={item.label}
                  initial={{ x: -10, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  whileHover={{ x: 2, color: "rgb(100 116 139)" }}
                >
                  {item.label}: {item.value}
                </motion.p>
              ))}
            </motion.div>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <ActivityIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Behavior Settings</p>
            </div>
          </div>
          <div>
            <motion.div 
              className="text-muted-foreground space-y-1 text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              {[
                { label: "Post", value: agent.settings?.POST_BEHAVIOR || "Not set" },
                { label: "Quote", value: agent.settings?.QUOTE_BEHAVIOR || "Not set" },
                { label: "Like", value: agent.settings?.LIKE_BEHAVIOR || "Not set" },
                { label: "Repost", value: agent.settings?.REPOST_BEHAVIOR || "Not set" },
                { label: "Reply", value: agent.settings?.REPLY_BEHAVIOR || "Not set" },
              ].map((item, index) => (
                <motion.p
                  key={item.label}
                  initial={{ x: -10, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  whileHover={{ x: 2, color: "rgb(100 116 139)" }}
                >
                  {item.label}: {item.value}
                </motion.p>
              ))}
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
