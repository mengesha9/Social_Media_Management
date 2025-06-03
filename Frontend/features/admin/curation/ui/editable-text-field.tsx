import { Input } from "@/components/ui/input"
import { motion } from "framer-motion"
import { EditIcon, LucideIcon, SaveIcon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"

interface EditableTextFieldProps {
  title: string
  icon: LucideIcon
  value: string
  placeholder?: string
  animationDelay?: number
  onSave?: (value: string) => void
}

export default function EditableTextField({
  title,
  icon: Icon,
  value,
  placeholder = "",
  animationDelay = 0.05,
  onSave
}: EditableTextFieldProps) {
  const [isEditMode, setIsEditMode] = useState(false)
  const [editedValue, setEditedValue] = useState(value)

  useEffect(() => {
    // Only sync value when not in edit mode
    if (!isEditMode) {
      setEditedValue(value)
    }
  }, [value, isEditMode])

  const handleEdit = () => {
    setIsEditMode(true)
    setEditedValue(value)
  }

  const handleCancel = () => {
    setIsEditMode(false)
    setEditedValue(value)
  }

  const handleSave = () => {
    if (onSave) {
      onSave(editedValue)
    }
    setIsEditMode(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave()
    } else if (e.key === 'Escape') {
      handleCancel()
    }
  }

  return (
    <motion.div 
      className="flex flex-col rounded-lg border border-gray-200 p-4"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        delay: animationDelay,
        type: "spring",
        stiffness: 300,
        damping: 20
      }}
      whileHover={{ 
        y: -2,
        boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
      }}
    >
      <div className="flex items-center justify-between mb-3">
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
      
      <div className="flex-1">
        {isEditMode ? (
          <Input
            value={editedValue}
            onChange={(e) => setEditedValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full"
            autoFocus
          />
        ) : (
          <div className="px-3 py-2 text-sm text-gray-700">
            {value || <span className="text-gray-400">{placeholder}</span>}
          </div>
        )}
      </div>
    </motion.div>
  )
} 