import { motion } from "framer-motion"
import { LucideIcon } from "lucide-react"
import { ReactNode } from "react"

interface SimpleSettingsCardProps {
  title: string
  icon: LucideIcon
  children: ReactNode
}

export default function SimpleSettingsCard({
  title,
  icon: Icon,
  children
}: SimpleSettingsCardProps) {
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
          <Icon className="text-muted-foreground h-5 w-5" />
        </motion.div>
        <div>
          <p className="text-muted-foreground text-xs">{title}</p>
        </div>
      </div>
      <div>
        <motion.div 
          className="text-muted-foreground text-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          {children}
        </motion.div>
      </div>
    </motion.div>
  )
} 