import { AnimatePresence, motion } from "framer-motion"
import { ChevronLeftIcon, ChevronRightIcon, EditIcon, MessageSquareIcon, PlusIcon, SaveIcon, SendIcon, Trash2Icon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

interface EditableMessageExamplesCardProps {
  messageExamples: MessageExample[][] | null | undefined
  onSave?: (conversations: MessageExample[][]) => void
}

export default function EditableMessageExamplesCard({ 
  messageExamples, 
  onSave 
}: EditableMessageExamplesCardProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const [isEditMode, setIsEditMode] = useState(false)
  const [editedConversations, setEditedConversations] = useState<MessageExample[][]>([])
  const [newMessage, setNewMessage] = useState({ user: '', content: '' })
  const [newConversationUser, setNewConversationUser] = useState('')
  const [newConversationContent, setNewConversationContent] = useState('')

  useEffect(() => {
    // Only sync conversations when not in edit mode
    if (!isEditMode) {
      setEditedConversations(messageExamples ? [...messageExamples] : [])
    }
  }, [messageExamples, isEditMode])

  // Calculate pagination
  const conversations = isEditMode ? editedConversations : (messageExamples || [])
  const totalConversations = conversations.length
  const totalPages = totalConversations
  const currentConversation = conversations[currentPage]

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

  const handleEdit = () => {
    setIsEditMode(true)
    setEditedConversations(messageExamples ? [...messageExamples] : [])
  }

  const handleCancel = () => {
    setIsEditMode(false)
    setEditedConversations(messageExamples ? [...messageExamples] : [])
    setNewMessage({ user: '', content: '' })
    setNewConversationUser('')
    setNewConversationContent('')
  }

  const handleSave = () => {
    if (onSave) {
      onSave(editedConversations)
    }
    setIsEditMode(false)
    setNewMessage({ user: '', content: '' })
    setNewConversationUser('')
    setNewConversationContent('')
  }

  const handleMessageChange = (msgIndex: number, field: 'user' | 'content', value: string) => {
    const updatedConversations = [...editedConversations]
    const conversation = [...updatedConversations[currentPage]]
    
    if (field === 'user') {
      conversation[msgIndex].user = value
    } else {
      conversation[msgIndex].content = { text: value }
    }
    
    updatedConversations[currentPage] = conversation
    setEditedConversations(updatedConversations)
  }

  const handleDeleteMessage = (msgIndex: number) => {
    const updatedConversations = [...editedConversations]
    const conversation = updatedConversations[currentPage].filter((_, i) => i !== msgIndex)
    
    if (conversation.length === 0) {
      // If no messages left, remove the conversation
      updatedConversations.splice(currentPage, 1)
      if (currentPage > 0 && currentPage >= updatedConversations.length) {
        setCurrentPage(currentPage - 1)
      }
    } else {
      updatedConversations[currentPage] = conversation
    }
    
    setEditedConversations(updatedConversations)
  }

  const handleAddMessage = () => {
    if (newMessage.user.trim() && newMessage.content.trim()) {
      const updatedConversations = [...editedConversations]
      const newMsg: MessageExample = {
        user: newMessage.user.trim(),
        content: { text: newMessage.content.trim() }
      }
      updatedConversations[currentPage] = [...updatedConversations[currentPage], newMsg]
      setEditedConversations(updatedConversations)
      setNewMessage({ user: '', content: '' })
    }
  }

  const handleDeleteConversation = () => {
    const updatedConversations = editedConversations.filter((_, i) => i !== currentPage)
    setEditedConversations(updatedConversations)
    
    if (currentPage > 0 && currentPage >= updatedConversations.length) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleAddConversation = () => {
    if (newConversationUser.trim() && newConversationContent.trim()) {
      const newConversation: MessageExample[] = [{
        user: newConversationUser.trim(),
        content: { text: newConversationContent.trim() }
      }]
      const updatedConversations = [...editedConversations, newConversation]
      setEditedConversations(updatedConversations)
      setCurrentPage(updatedConversations.length - 1)
      setNewConversationUser('')
      setNewConversationContent('')
    }
  }

  const getMessageContent = (content: { text: string } | Record<string, unknown>): string => {
    if (typeof content === "object" && "text" in content) {
      return (content as { text: string }).text
    }
    return JSON.stringify(content)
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
            <p className="text-muted-foreground text-sm">Message Examples</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {totalPages > 0 && (
            <span className="text-xs text-muted-foreground">
              {currentPage + 1} of {totalPages}
            </span>
          )}
          {!isEditMode ? (
            <motion.button
              onClick={handleEdit}
              className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 hover:text-gray-800 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <EditIcon className="h-4 w-4" />
            </motion.button>
          ) : (
            <div className="flex items-center gap-1">
              <motion.button
                onClick={handleSave}
                className="p-1.5 rounded-md text-green-600 hover:bg-green-100 hover:text-green-700 transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <SaveIcon className="h-4 w-4" />
              </motion.button>
              <motion.button
                onClick={handleCancel}
                className="p-1.5 rounded-md text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <XIcon className="h-4 w-4" />
              </motion.button>
            </div>
          )}
        </div>
      </div>
      
      <div className="flex-1 flex flex-col justify-between">
        <div className="mb-4">
          <AnimatePresence mode="wait">
            {currentConversation && (
              <motion.div
                key={`msg-example-${currentPage}`}
                className="rounded-lg border border-orange-200 bg-orange-50/30 p-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white text-xs font-medium">
                      {currentPage + 1}
                    </div>
                    <span className="text-sm font-medium text-orange-700">Conversation Example</span>
                  </div>
                  {isEditMode && totalPages > 0 && (
                    <motion.button
                      onClick={handleDeleteConversation}
                      className="p-1.5 rounded-md text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Trash2Icon className="h-4 w-4" />
                    </motion.button>
                  )}
                </div>
                <div className="space-y-3">
                  {currentConversation.map((message: MessageExample, msgIndex: number) => (
                    <motion.div 
                      key={`msg-${currentPage}-${msgIndex}`} 
                      className={`flex items-start gap-2 p-3 rounded-lg ${
                        !isEditMode && (message.user.toLowerCase().includes('customer') || message.user.toLowerCase().includes('user'))
                          ? 'bg-gray-100 border-l-4 border-l-gray-300' 
                          : 'bg-gray-100 border border-gray-200 border-l-4 border-l-gray-300'
                      }`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: msgIndex * 0.05 }}
                    >
                      {isEditMode ? (
                        <div className="flex-1 space-y-2">
                          <input
                            type="text"
                            value={message.user || ''}
                            onChange={(e) => handleMessageChange(msgIndex, 'user', e.target.value)}
                            className="w-full px-2 py-1 text-xs font-semibold rounded border border-gray-300 focus:border-blue-500 focus:outline-none"
                            placeholder="User name..."
                          />
                          <textarea
                            value={getMessageContent(message.content) || ''}
                            onChange={(e) => handleMessageChange(msgIndex, 'content', e.target.value)}
                            className="w-full p-2 text-sm leading-relaxed rounded-md border border-gray-300 focus:border-blue-500 focus:outline-none resize-none"
                            rows={2}
                            placeholder="Message content..."
                          />
                        </div>
                      ) : (
                        <div className="flex items-start gap-2">
                          <div className="text-sm font-medium text-gray-600 min-w-fit">{message.user}:</div>
                          <div className="text-sm text-gray-700 leading-relaxed flex-1">
                            {getMessageContent(message.content)}
                          </div>
                        </div>
                      )}
                      {isEditMode && (
                        <motion.button
                          onClick={() => handleDeleteMessage(msgIndex)}
                          className="p-1.5 rounded-md text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Trash2Icon className="h-4 w-4" />
                        </motion.button>
                      )}
                    </motion.div>
                  ))}
                  
                  {isEditMode && (
                    <motion.div
                      className="flex flex-col gap-2 p-3 rounded-lg border border-dashed border-gray-300 bg-gray-50/50"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="flex items-center gap-2">
                        <SendIcon className="h-4 w-4 text-gray-400" />
                        <span className="text-xs text-gray-600">Add new message</span>
                      </div>
                      <input
                        type="text"
                        value={newMessage.user}
                        onChange={(e) => setNewMessage({ ...newMessage, user: e.target.value })}
                        className="w-full px-2 py-1 text-xs font-semibold rounded border border-gray-300 focus:border-blue-500 focus:outline-none"
                        placeholder="User name..."
                      />
                      <textarea
                        value={newMessage.content}
                        onChange={(e) => setNewMessage({ ...newMessage, content: e.target.value })}
                        className="w-full p-2 text-sm leading-relaxed rounded-md border border-gray-300 focus:border-blue-500 focus:outline-none resize-none"
                        rows={2}
                        placeholder="Message content..."
                      />
                      <motion.button
                        onClick={handleAddMessage}
                        disabled={!newMessage.user.trim() || !newMessage.content.trim()}
                        className={`self-end px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                          newMessage.user.trim() && newMessage.content.trim()
                            ? 'bg-green-600 text-white hover:bg-green-700' 
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                        whileHover={newMessage.user.trim() && newMessage.content.trim() ? { scale: 1.02 } : {}}
                        whileTap={newMessage.user.trim() && newMessage.content.trim() ? { scale: 0.98 } : {}}
                      >
                        Add Message
                      </motion.button>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Add new conversation form - outside of AnimatePresence to avoid conflicts */}
          {isEditMode && (
            <motion.div
              className="mt-4 p-4 rounded-lg border border-dashed border-orange-300 bg-orange-50/30"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-center gap-2 mb-3">
                <PlusIcon className="h-4 w-4 text-orange-600" />
                <span className="text-sm font-medium text-orange-700">Add New Conversation</span>
              </div>
              <div className="space-y-2">
                <input
                  type="text"
                  value={newConversationUser}
                  onChange={(e) => setNewConversationUser(e.target.value)}
                  className="w-full px-2 py-1 text-xs font-semibold rounded border border-orange-300 focus:border-orange-500 focus:outline-none"
                  placeholder="First user name..."
                />
                <textarea
                  value={newConversationContent}
                  onChange={(e) => setNewConversationContent(e.target.value)}
                  className="w-full p-2 text-sm leading-relaxed rounded-md border border-orange-300 focus:border-orange-500 focus:outline-none resize-none"
                  rows={2}
                  placeholder="First message content..."
                />
                <motion.button
                  onClick={handleAddConversation}
                  disabled={!newConversationUser.trim() || !newConversationContent.trim()}
                  className={`w-full px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    newConversationUser.trim() && newConversationContent.trim()
                      ? 'bg-orange-600 text-white hover:bg-orange-700' 
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                  whileHover={newConversationUser.trim() && newConversationContent.trim() ? { scale: 1.02 } : {}}
                  whileTap={newConversationUser.trim() && newConversationContent.trim() ? { scale: 0.98 } : {}}
                >
                  Add Conversation
                </motion.button>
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