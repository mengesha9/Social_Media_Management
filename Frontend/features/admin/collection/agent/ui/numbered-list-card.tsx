import { motion } from "framer-motion"
import { ChevronLeftIcon, ChevronRightIcon, LucideIcon } from "lucide-react"
import { useState } from "react"

interface NumberedListCardProps {
  title: string
  icon: LucideIcon
  items: string[]
  itemKeyPrefix: string
  animationDelay?: number
  itemsPerPage?: number
}

export default function NumberedListCard({
  title,
  icon: Icon,
  items,
  itemKeyPrefix,
  animationDelay = 0.05,
  itemsPerPage = 4
}: NumberedListCardProps) {
  const [currentPage, setCurrentPage] = useState(0)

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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <motion.div 
            className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
            whileHover={{ scale: 1.05 }}
            transition={{ duration: 0.2 }}
          >
            <Icon className="text-muted-foreground h-5 w-5" />
          </motion.div>
          <div>
            <p className="text-gray-700 text-sm">{title}</p>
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
      
      <div>
        <div className="space-y-3">
          {currentItems.map((item, index) => {
            const originalIndex = startIndex + index
            return (
              <motion.div
                key={`${itemKeyPrefix}-${originalIndex}-${item?.substring(0, 10) || 'empty'}`}
                className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50/50"
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ 
                  delay: index * animationDelay,
                  type: "spring",
                  stiffness: 500,
                  damping: 25
                }}
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-medium text-white">
                  {originalIndex + 1}
                </div>
                <span className="flex-1 text-sm leading-relaxed">{item}</span>
              </motion.div>
            )
          })}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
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
                    ? 'bg-primary text-white'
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
    </motion.div>
  )
} 