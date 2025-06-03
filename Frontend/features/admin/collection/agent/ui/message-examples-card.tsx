import { motion } from "framer-motion"
import { ChevronLeftIcon, ChevronRightIcon, MessageSquareIcon } from "lucide-react"
import { useState } from "react"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

interface MessageExamplesCardProps {
  messageExamples: MessageExample[][] | null | undefined
}

export default function MessageExamplesCard({ messageExamples }: MessageExamplesCardProps) {
  const [currentPage, setCurrentPage] = useState(0)

  // Calculate pagination
  const totalConversations = messageExamples?.length || 0
  const totalPages = totalConversations
  const currentConversation = messageExamples?.[currentPage]

  const goToNextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1)
    }
  }

  const goToPrevPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1)
    }
  }

  const goToPage = (pageIndex: number) => {
    setCurrentPage(pageIndex)
  }

  return (
    <motion.div 
      className="flex flex-col rounded-lg border border-gray-200 p-4"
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
      <div className="flex items-center justify-between mb-4">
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
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">
              {currentPage + 1} of {totalPages}
            </span>
          </div>
        )}
      </div>
      
      <div className="flex-1 flex flex-col justify-between">
        <div className="mb-4">
          {currentConversation && (
            <motion.div
              key={`msg-example-${currentPage}`}
              className="rounded-lg border border-orange-200 bg-orange-50/30 p-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white text-xs font-medium">
                  {currentPage + 1}
                </div>
                <span className="text-sm font-medium text-orange-700">Conversation Example</span>
              </div>
              <div className="space-y-3">
                {currentConversation.map((message: MessageExample, msgIndex: number) => (
                  <motion.div 
                    key={`msg-${currentPage}-${msgIndex}-${message.user}`} 
                    className={`flex items-start gap-2 p-3 rounded-lg ${
                      message.user.toLowerCase().includes('customer') || message.user.toLowerCase().includes('user')
                        ? 'bg-gray-100 border-l-4 border-l-gray-300' 
                        : 'bg-gray-100 border border-gray-200 border-l-4 border-l-gray-300'
                    }`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: msgIndex * 0.05 }}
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
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
            <motion.button
              onClick={goToPrevPage}
              disabled={currentPage === 0}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                currentPage === 0
                  ? 'text-gray-400 cursor-not-allowed'
                  : `text-gray-600 hover:bg-gray-100 hover:text-gray-800`
              }`}
              whileHover={currentPage > 0 ? { scale: 1.02 } : {}}
              whileTap={currentPage > 0 ? { scale: 0.98 } : {}}
            >
              <ChevronLeftIcon className="h-3 w-3" />
              Previous
            </motion.button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => (
                <motion.button
                  key={i}
                  onClick={() => goToPage(i)}
                  className={`h-6 w-6 rounded text-xs font-medium transition-colors ${
                    i === currentPage
                      ? 'bg-orange-500 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  {i + 1}
                </motion.button>
              ))}
            </div>

            <motion.button
              onClick={goToNextPage}
              disabled={currentPage === totalPages - 1}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                currentPage === totalPages - 1
                  ? 'text-gray-400 cursor-not-allowed'
                  : `text-gray-600 hover:bg-gray-100 hover:text-gray-800`
              }`}
              whileHover={currentPage < totalPages - 1 ? { scale: 1.02 } : {}}
              whileTap={currentPage < totalPages - 1 ? { scale: 0.98 } : {}}
            >
              Next
              <ChevronRightIcon className="h-3 w-3" />
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  )
} 