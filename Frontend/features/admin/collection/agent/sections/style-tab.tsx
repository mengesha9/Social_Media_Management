import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { MessageSquareIcon, PaletteIcon, PenToolIcon } from "lucide-react"

export default function StyleTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <div className="space-y-4">
      <motion.div 
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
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
        {agent.style?.all && agent.style.all.length > 0 && (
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
                <PaletteIcon className="text-muted-foreground h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-muted-foreground text-xs">General Style</p>
              </div>
            </div>
            <div>
              <div className="space-y-2">
                {agent.style.all.map((item, index) => (
                  <motion.div
                    key={`style-all-${index}-${item?.substring(0, 10) || 'empty'}`}
                    className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50/50"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <div className="flex h-5 w-5 items-center justify-center rounded bg-blue-100 text-blue-600 text-xs font-medium mt-0.5">
                      {index + 1}
                    </div>
                    <span className="text-sm text-muted-foreground leading-relaxed">{item}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {agent.style?.chat && agent.style.chat.length > 0 && (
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
                <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-muted-foreground text-xs">Chat Style</p>
              </div>
            </div>
            <div>
              <div className="space-y-2">
                {agent.style.chat.map((item, index) => (
                  <motion.div
                    key={`style-chat-${index}-${item?.substring(0, 10) || 'empty'}`}
                    className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50/50"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <div className="flex h-5 w-5 items-center justify-center rounded bg-green-100 text-green-600 text-xs font-medium mt-0.5">
                      {index + 1}
                    </div>
                    <span className="text-sm text-muted-foreground leading-relaxed">{item}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {agent.style?.post && agent.style.post.length > 0 && (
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
                <PenToolIcon className="text-muted-foreground h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-muted-foreground text-xs">Post Style</p>
              </div>
            </div>
            <div>
              <div className="space-y-2">
                {agent.style.post.map((item, index) => (
                  <motion.div
                    key={`style-post-${index}-${item?.substring(0, 10) || 'empty'}`}
                    className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50/50"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <div className="flex h-5 w-5 items-center justify-center rounded bg-purple-100 text-purple-600 text-xs font-medium mt-0.5">
                      {index + 1}
                    </div>
                    <span className="text-sm text-muted-foreground leading-relaxed">{item}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  )
}
