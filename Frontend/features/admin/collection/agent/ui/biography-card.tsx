import { motion } from "framer-motion"
import { UserIcon } from "lucide-react"

interface BiographyCardProps {
  bio: string | string[] | null | undefined
}

export default function BiographyCard({ bio }: BiographyCardProps) {
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    return Array.isArray(bio) ? bio : [bio]
  }

  const bioItems = getBioArray(bio)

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
          <UserIcon className="text-muted-foreground h-5 w-5" />
        </motion.div>
        <div>
          <p className="text-gray-700 text-sm">Biography</p>
        </div>
      </div>
      <div>
        <div className="space-y-3">
          {bioItems.map((item: string, index: number) => (
            <motion.div 
              key={`bio-${index}-${item?.substring(0, 10) || 'empty'}`} 
              className="flex items-start gap-3 p-3 rounded-lg border border-gray-100 bg-gray-50/50"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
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