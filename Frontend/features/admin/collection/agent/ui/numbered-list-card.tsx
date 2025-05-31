import { motion } from "framer-motion"
import { LucideIcon } from "lucide-react"

interface NumberedListCardProps {
  title: string
  icon: LucideIcon
  items: string[]
  itemKeyPrefix: string
  animationDelay?: number
}

export default function NumberedListCard({
  title,
  icon: Icon,
  items,
  itemKeyPrefix,
  animationDelay = 0.05
}: NumberedListCardProps) {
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
      <div>
        <div className="space-y-3">
          {items.map((item, index) => (
            <motion.div
              key={`${itemKeyPrefix}-${index}-${item?.substring(0, 10) || 'empty'}`}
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
                {index + 1}
              </div>
              <span className="flex-1 text-sm leading-relaxed">{item}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  )
} 