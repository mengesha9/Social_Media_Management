import { Badge } from "@/components/ui/badge"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { BookOpenIcon, MessageSquareIcon } from "lucide-react"

export default function BehaviorTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const renderKnowledgeItem = (
    item: string | { path: string; shared?: boolean }
  ) => {
    if (typeof item === "string") {
      return item
    }
    return (
      <span className="flex items-center gap-1">
        {item.path}
        {item.shared && (
          <Badge variant="outline" className="ml-1 text-xs">
            Shared
          </Badge>
        )}
      </span>
    )
  }

  type MessageExample = {
    user: string
    content: { text: string } | Record<string, unknown>
  }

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
              <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Message Examples</p>
            </div>
          </div>
          <div>
            {agent.messageExamples?.map((conversation, convIndex) => (
              <motion.div
                key={`msg-example-${convIndex}`}
                className="mb-6 rounded-lg border border-orange-200 bg-orange-50/30 p-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: convIndex * 0.1 }}
              >
                <div className="mb-3 flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white text-xs font-medium">
                    {convIndex + 1}
                  </div>
                  <span className="text-xs font-medium text-orange-700">Conversation Example</span>
                </div>
                <div className="space-y-3">
                  {conversation.map((message: MessageExample, msgIndex: number) => (
                    <motion.div 
                      key={`msg-${convIndex}-${msgIndex}-${message.user}`} 
                      className={`flex items-start gap-3 p-3 rounded-lg ${
                        message.user.toLowerCase().includes('customer') || message.user.toLowerCase().includes('user')
                          ? 'bg-gray-100 border-l-4 border-l-gray-400' 
                          : 'bg-blue-100 border-l-4 border-l-blue-400'
                      }`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: (convIndex * 0.1) + (msgIndex * 0.05) }}
                    >
                      <div className="text-xs font-semibold text-gray-600 min-w-fit">{message.user}:</div>
                      <div className="text-sm text-gray-700 leading-relaxed">
                        {typeof message.content === "object" &&
                        "text" in message.content
                          ? (message.content as { text: string }).text
                          : JSON.stringify(message.content)}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            ))}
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
              <MessageSquareIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Post Examples</p>
            </div>
          </div>
          <div>
            <div className="space-y-3">
              {agent.postExamples?.map((post, index) => (
                <motion.div 
                  key={`post-${index}-${post?.substring(0, 10) || 'empty'}`} 
                  className="flex items-start gap-3 p-4 rounded-lg border border-gray-100 bg-green-50/30"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-white text-xs font-medium mt-0.5">
                    {index + 1}
                  </div>
                  <p className="text-sm leading-relaxed text-gray-700">{post}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 md:col-span-2"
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
              <BookOpenIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Knowledge Base</p>
            </div>
          </div>
          <div>
            <div className="space-y-3">
              {agent.knowledge?.map((item, index) => (
                <motion.div 
                  key={`knowledge-${index}-${typeof item === 'string' ? item.substring(0, 10) : item.path?.substring(0, 10) || 'empty'}`} 
                  className="flex items-start gap-3 p-4 rounded-lg border border-gray-100 bg-blue-50/30"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-white text-xs font-medium mt-0.5">
                    K{index + 1}
                  </div>
                  <div className="text-sm leading-relaxed text-gray-700">
                    {renderKnowledgeItem(item)}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
