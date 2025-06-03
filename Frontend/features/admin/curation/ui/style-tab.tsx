import { useCharacter } from "@/context/admin/character-provider"
import { motion } from "framer-motion"
import { MessageSquareIcon, PaletteIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import EditableColoredListCard from "./editable-colored-list-card"

interface StyleFormData {
  style: {
    all?: string[]
    chat?: string[]
    post?: string[]
  }
}

export default function StyleTab() {
  const { characterData, updateStyleField } = useCharacter()

  const { watch, setValue } = useForm<StyleFormData>({
    defaultValues: {
      style: {
        all: characterData.style?.all && characterData.style.all.length > 0 
          ? characterData.style.all 
          : [''],
        chat: characterData.style?.chat && characterData.style.chat.length > 0 
          ? characterData.style.chat 
          : [''],
        post: characterData.style?.post && characterData.style.post.length > 0 
          ? characterData.style.post 
          : [''],
      }
    }
  })

  // Watch for form value changes
  const formValues = watch()

  // Handle save with form values
  const handleStyleSave = (type: 'all' | 'chat' | 'post') => (items: string[]) => {
    setValue(`style.${type}`, items)
    updateStyleField(type, items)
  }

  return (
    <form>
      <motion.div 
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: {
              staggerChildren: 0.15
            }
          }
        }}
      >
        {formValues.style?.all && (
          <EditableColoredListCard 
            title="General Style"
            icon={PaletteIcon}
            items={formValues.style.all}
            itemKeyPrefix="style-all"
            colorTheme="blue"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={handleStyleSave('all')}
          />
        )}

        {formValues.style?.chat && (
          <EditableColoredListCard 
            title="Chat Style"
            icon={MessageSquareIcon}
            items={formValues.style.chat}
            itemKeyPrefix="style-chat"
            colorTheme="green"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={handleStyleSave('chat')}
          />
        )}

        {formValues.style?.post && (
          <EditableColoredListCard 
            title="Post Style"
            icon={PaletteIcon}
            items={formValues.style.post}
            itemKeyPrefix="style-post"
            colorTheme="purple"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={handleStyleSave('post')}
          />
        )}
      </motion.div>
    </form>
  )
} 