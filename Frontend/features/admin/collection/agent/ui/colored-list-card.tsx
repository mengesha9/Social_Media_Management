import { motion } from "framer-motion"
import { ChevronLeftIcon, ChevronRightIcon, LucideIcon } from "lucide-react"
import { ReactNode, useState } from "react"

type ColorTheme = 'green' | 'blue' | 'orange' | 'purple'

interface ColoredListCardProps {
  title: string
  icon: LucideIcon
  items: unknown[]
  itemKeyPrefix: string
  colorTheme: ColorTheme
  badgePrefix?: string
  animationDelay?: number
  renderItem?: (item: unknown, index: number) => ReactNode
  fullWidth?: boolean
  itemsPerPage?: number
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

export default function ColoredListCard({
  title,
  icon: Icon,
  items,
  itemKeyPrefix,
  colorTheme,
  badgePrefix = '',
  animationDelay = 0.05,
  renderItem,
  fullWidth = false,
  itemsPerPage = 4
}: ColoredListCardProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const styles = colorStyles[colorTheme]

  const defaultRenderItem = (item: unknown) => {
    return typeof item === 'string' ? item : JSON.stringify(item)
  }

  // Calculate pagination
  const totalItems = items?.length || 0
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = currentPage * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const currentItems = items?.slice(startIndex, endIndex) || []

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

  // Calculate the minimum height needed for consistent card sizing
  const itemHeight = 76 // Approximate height of each item (p-4 + gap + text)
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
            <p className="text-muted-foreground text-sm">{title}</p>
          </div>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">
              {startIndex + 1}-{endIndex} of {totalItems}
            </span>
          </div>
        )}
      </div>
      
      <div className="flex-1 flex flex-col justify-between">
        <div 
          className="space-y-3"
          style={{ minHeight: totalPages > 1 ? `${minContentHeight}px` : 'auto' }}
        >
          {currentItems.map((item, index) => {
            const originalIndex = startIndex + index
            return (
              <motion.div 
                key={`${itemKeyPrefix}-${originalIndex}-${typeof item === 'string' ? item.substring(0, 10) : originalIndex}`} 
                className={`flex items-start gap-3 p-4 rounded-lg border border-gray-100 ${styles.background}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * animationDelay }}
              >
                <div className={`flex h-6 w-6 items-center justify-center rounded-full ${styles.badgeColor} text-white text-xs font-medium mt-0.5`}>
                  {badgePrefix}{originalIndex + 1}
                </div>
                <div className="flex-1 text-sm leading-relaxed text-gray-700">
                  {renderItem ? renderItem(item, originalIndex) : defaultRenderItem(item)}
                </div>
              </motion.div>
            )
          })}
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