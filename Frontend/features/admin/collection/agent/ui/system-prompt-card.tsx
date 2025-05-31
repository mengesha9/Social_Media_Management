import { motion } from "framer-motion"
import { BrainIcon } from "lucide-react"

interface SystemPromptCardProps {
  system: string | null
}

export default function SystemPromptCard({ system }: SystemPromptCardProps) {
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
          <BrainIcon className="text-muted-foreground h-5 w-5" />
        </motion.div>
        <div>
          <p className="text-gray-700 text-sm">System Prompt</p>
        </div>
      </div>
      <div>
        <p className="bg-muted rounded-lg p-4 text-sm whitespace-pre-wrap">
          {system}
        </p>
      </div>
    </motion.div>
  )
} 