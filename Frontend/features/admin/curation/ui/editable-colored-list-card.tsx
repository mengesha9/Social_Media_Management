import { AnimatePresence, motion } from "framer-motion"
import { ChevronLeftIcon, ChevronRightIcon, EditIcon, LucideIcon, PlusIcon, SaveIcon, Trash2Icon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"

type ColorTheme = 'green' | 'blue' | 'orange' | 'purple'

interface EditableColoredListCardProps {
  title: string
  icon: LucideIcon
  items: string[]
  itemKeyPrefix: string
  colorTheme: ColorTheme
  badgePrefix?: string
  animationDelay?: number
  fullWidth?: boolean
  itemsPerPage?: number
  onSave?: (items: string[]) => void
}

const colorStyles = {
  green: {
    background: 'bg-green-50/30',
    badgeColor: 'bg-green-500',
    borderColor: 'border-green-200'
  },
  blue: {
    background: 'bg-blue-50/30',
    badgeColor: 'bg-blue-500',
    borderColor: 'border-blue-200'
  },
  orange: {
    background: 'bg-orange-50/30',
    badgeColor: 'bg-orange-500',
    borderColor: 'border-orange-200'
  },
  purple: {
    background: 'bg-purple-50/30',
    badgeColor: 'bg-purple-500',
    borderColor: 'border-purple-200'
  }
}

export default function EditableColoredListCard({
  title,
  icon: Icon,
  items,
  itemKeyPrefix,
  colorTheme,
  badgePrefix = '',
  animationDelay = 0.05,
  fullWidth = false,
  itemsPerPage = 4,
  onSave
}: EditableColoredListCardProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const [isEditMode, setIsEditMode] = useState(false)
  const [editedItems, setEditedItems] = useState<string[]>([])
  const [newItem, setNewItem] = useState('')
  
  const styles = colorStyles[colorTheme]

  useEffect(() => {
    // Only sync items when not in edit mode
    if (!isEditMode) {
      setEditedItems([...items])
    }
  }, [items, isEditMode])

  // Use internal state when editing, props when viewing
  const displayItems = isEditMode ? editedItems : items
  
  // Calculate pagination
  const totalItems = displayItems.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = currentPage * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const currentItems = displayItems.slice(startIndex, endIndex)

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
    // Ensure we're using the latest items from props
    setEditedItems([...items])
  }

  const handleCancel = () => {
    setIsEditMode(false)
    setEditedItems([...items])
    setNewItem('')
  }

  const handleSave = () => {
    if (onSave) {
      onSave(editedItems)
    }
    setIsEditMode(false)
    setNewItem('')
  }

  const handleItemChange = (index: number, value: string) => {
    const updatedItems = [...editedItems]
    const actualIndex = startIndex + index
    updatedItems[actualIndex] = value
    setEditedItems(updatedItems)
  }

  const handleDeleteItem = (index: number) => {
    const actualIndex = startIndex + index
    const updatedItems = editedItems.filter((_, i) => i !== actualIndex)
    setEditedItems(updatedItems)
    
    // Adjust current page if needed
    const newTotalPages = Math.ceil(updatedItems.length / itemsPerPage)
    if (currentPage >= newTotalPages && currentPage > 0) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleAddItem = () => {
    if (newItem.trim()) {
      setEditedItems([...editedItems, newItem.trim()])
      setNewItem('')
      // Go to last page to show new item
      const newTotalPages = Math.ceil((editedItems.length + 1) / itemsPerPage)
      setCurrentPage(newTotalPages - 1)
    }
  }

  // Calculate the minimum height needed for consistent card sizing
  const itemHeight = isEditMode ? 120 : 76 // Larger height for edit mode
  const minContentHeight = itemHeight * itemsPerPage

  return (
    <motion.div 
      className={`flex flex-col rounded-lg border border-gray-200 p-4 ${fullWidth ? 'md:col-span-2' : ''}`}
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
            <Icon className="text-muted-foreground h-5 w-5" />
          </motion.div>
          <div>
            <p className="text-muted-foreground text-xs">{title}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {totalPages > 1 && (
            <span className="text-xs text-muted-foreground">
              {startIndex + 1}-{endIndex} of {totalItems}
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
        <div 
          className="space-y-3"
          style={{ minHeight: totalPages > 1 ? `${minContentHeight}px` : 'auto' }}
        >
          <AnimatePresence mode="wait">
            {currentItems.map((item, index) => {
              const originalIndex = startIndex + index
              return (
                <motion.div 
                  key={`${itemKeyPrefix}-${originalIndex}`} 
                  className={`flex items-start gap-3 p-4 rounded-lg border border-gray-100 ${styles.background}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * animationDelay }}
                >
                  <div className={`flex h-6 w-6 items-center justify-center rounded-full ${styles.badgeColor} text-white text-xs font-medium mt-0.5`}>
                    {badgePrefix}{originalIndex + 1}
                  </div>
                  {isEditMode ? (
                    <>
                      <textarea
                        value={item || ''}
                        onChange={(e) => handleItemChange(index, e.target.value)}
                        className="flex-1 p-2 text-sm leading-relaxed rounded-md border border-gray-300 focus:border-blue-500 focus:outline-none resize-none"
                        rows={2}
                        autoComplete="off"
                        spellCheck="false"
                      />
                      <motion.button
                        onClick={() => handleDeleteItem(index)}
                        className="p-1.5 rounded-md text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Trash2Icon className="h-4 w-4" />
                      </motion.button>
                    </>
                  ) : (
                    <span className="flex-1 text-sm leading-relaxed text-gray-700">{item}</span>
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>

          {isEditMode && currentPage === totalPages - 1 && (
            <motion.div
              className="flex items-start gap-3 p-4 rounded-lg border border-dashed border-gray-300 bg-gray-50/50"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-400 text-white text-xs font-medium mt-0.5">
                <PlusIcon className="h-3 w-3" />
              </div>
              <textarea
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleAddItem()
                  }
                }}
                placeholder={`Add new ${title.toLowerCase()} item...`}
                className="flex-1 p-2 text-sm leading-relaxed rounded-md border border-gray-300 focus:border-blue-500 focus:outline-none resize-none"
                rows={2}
              />
              <motion.button
                onClick={handleAddItem}
                disabled={!newItem.trim()}
                className={`p-1.5 rounded-md transition-colors ${
                  newItem.trim() 
                    ? 'text-green-600 hover:bg-green-100 hover:text-green-700' 
                    : 'text-gray-400 cursor-not-allowed'
                }`}
                whileHover={newItem.trim() ? { scale: 1.05 } : {}}
                whileTap={newItem.trim() ? { scale: 0.95 } : {}}
              >
                <PlusIcon className="h-4 w-4" />
              </motion.button>
            </motion.div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-4">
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
                      ? `${styles.badgeColor} text-white`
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