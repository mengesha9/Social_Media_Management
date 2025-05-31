import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Badge } from "@/components/ui/badge"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { CalendarIcon, CheckCircle2, UserIcon, XCircle } from "lucide-react"

export default function ContextHeader({
  agent,
  user,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
  user: InferSelectModel<typeof usersTable> | null
}) {
  const formatDate = (timestamp: number | Date) => {
    const date =
      typeof timestamp === "number" ? new Date(timestamp * 1000) : timestamp
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <motion.div 
      className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <div>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <motion.div 
              className="bg-background rounded-lg border p-3"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
            >
              <TwitterIcon className="h-8 w-8" />
            </motion.div>
            <div>
              <motion.h1 
                className="text-lg font-medium"
                whileHover={{ color: "rgb(59 130 246)" }}
                transition={{ duration: 0.2 }}
              >
                {agent.name}
              </motion.h1>
              <motion.p 
                className="text-muted-foreground text-sm"
                whileHover={{ color: "rgb(100 116 139)" }}
                transition={{ duration: 0.2 }}
              >
                @{agent.username}
              </motion.p>
            </div>
          </div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 500, damping: 25 }}
          >
            <Badge variant={agent.enabled ? "default" : "secondary"}>
              {agent.enabled ? (
                <>
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  Enabled
                </>
              ) : (
                <>
                  <XCircle className="mr-1 h-3 w-3" />
                  Disabled
                </>
              )}
            </Badge>
          </motion.div>
        </div>
      </div>
      <div>
        <motion.div 
          className="grid gap-4 md:grid-cols-3"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: {
                staggerChildren: 0.1
              }
            }
          }}
        >
          <motion.div 
            className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 transition-colors"
            variants={{
              hidden: { opacity: 0, y: 20 },
              visible: { opacity: 1, y: 0 }
            }}
            whileHover={{ 
              borderColor: "rgb(209 213 219)",
              backgroundColor: "rgb(249 250 251)"
            }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
          >
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
            >
              <UserIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Owner</p>
              <motion.p 
                className="font-medium"
                whileHover={{ color: "rgb(59 130 246)" }}
                transition={{ duration: 0.2 }}
              >
                {user?.fullName || "Demo User"}
              </motion.p>
            </div>
          </motion.div>
          <motion.div 
            className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 transition-colors"
            variants={{
              hidden: { opacity: 0, y: 20 },
              visible: { opacity: 1, y: 0 }
            }}
            whileHover={{ 
              borderColor: "rgb(209 213 219)",
              backgroundColor: "rgb(249 250 251)"
            }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
          >
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
            >
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Created</p>
              <motion.p 
                className="font-medium"
                whileHover={{ color: "rgb(59 130 246)" }}
                transition={{ duration: 0.2 }}
              >
                {formatDate(agent.createdAt)}
              </motion.p>
            </div>
          </motion.div>
          <motion.div 
            className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 transition-colors"
            variants={{
              hidden: { opacity: 0, y: 20 },
              visible: { opacity: 1, y: 0 }
            }}
            whileHover={{ 
              borderColor: "rgb(209 213 219)",
              backgroundColor: "rgb(249 250 251)"
            }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
          >
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 17 }}
            >
              <CalendarIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div className="text-sm">
              <p className="text-muted-foreground text-xs">Updated</p>
              <motion.p 
                className="font-medium"
                whileHover={{ color: "rgb(59 130 246)" }}
                transition={{ duration: 0.2 }}
              >
                {formatDate(agent.updatedAt)}
              </motion.p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  )
}
