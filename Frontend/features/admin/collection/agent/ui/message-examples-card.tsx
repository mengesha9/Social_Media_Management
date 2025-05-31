import { motion } from "framer-motion"
import { MessageSquareIcon } from "lucide-react"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

interface MessageExamplesCardProps {
  messageExamples: MessageExample[][] | null | undefined
}

export default function MessageExamplesCard({ messageExamples }: MessageExamplesCardProps) {
  return (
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
        {messageExamples?.map((conversation, convIndex) => (
          <motion.div
            key={`msg-example-${convIndex}`}
            className="mb-6 rounded-lg border border-orange-200 bg-orange-50/30 p-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: convIndex * 0.1 }}
          >
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white text-xs font-medium">
                {convIndex + 1}
              </div>
              <span className="text-sm font-medium text-orange-700">Conversation Example</span>
            </div>
            <div className="space-y-3">
              {conversation.map((message: MessageExample, msgIndex: number) => (
                <motion.div 
                  key={`msg-${convIndex}-${msgIndex}-${message.user}`} 
                  className={`flex items-start gap-2 p-3 rounded-lg ${
                    message.user.toLowerCase().includes('customer') || message.user.toLowerCase().includes('user')
                      ? 'bg-gray-100 border-l-4 border-l-gray-300' 
                      : 'bg-gray-100 border border-gray-200 border-l-4 border-l-gray-300'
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
  )
} 