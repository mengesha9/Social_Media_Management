import { useCharacter } from "@/context/admin/character-provider"
import { motion } from "framer-motion"
import { BrainIcon, HashIcon, SparklesIcon, UserIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import EditableColoredListCard from "./editable-colored-list-card"

interface ProfileFormData {
  bio: string[]
  topics: string[]
  adjectives: string[]
  lore: string[]
}

export default function ProfileTab() {
  const { characterData, updateField } = useCharacter()
  
  // Convert bio to array format
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    if (Array.isArray(bio)) return bio
    if (typeof bio === 'string') return [bio]
    return []
  }

  const { watch, setValue } = useForm<ProfileFormData>({
    defaultValues: {
      bio: getBioArray(characterData.bio).length > 0 ? getBioArray(characterData.bio) : [''],
      topics: characterData.topics && characterData.topics.length > 0 ? characterData.topics : [''],
      adjectives: characterData.adjectives && characterData.adjectives.length > 0 ? characterData.adjectives : [''],
      lore: characterData.lore && characterData.lore.length > 0 ? characterData.lore : [''],
    }
  })

  // Watch for form value changes
  const formValues = watch()

  // Handle save with form values
  const handleBioSave = (items: string[]) => {
    setValue('bio', items)
    updateField('bio', items)
  }

  const handleTopicsSave = (items: string[]) => {
    setValue('topics', items)
    updateField('topics', items)
  }

  const handleAdjectivesSave = (items: string[]) => {
    setValue('adjectives', items)
    updateField('adjectives', items)
  }

  const handleLoreSave = (items: string[]) => {
    setValue('lore', items)
    updateField('lore', items)
  }

  return (
    <form>
      <motion.div 
        className="grid gap-4 md:grid-cols-2"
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
        <EditableColoredListCard 
          title="Biography"
          icon={UserIcon}
          items={formValues.bio}
          itemKeyPrefix="bio"
          colorTheme="green"
          animationDelay={0.1}
          itemsPerPage={4}
          onSave={handleBioSave}
        />

        <EditableColoredListCard 
          title="Topics"
          icon={HashIcon}
          items={formValues.topics}
          itemKeyPrefix="topics"
          colorTheme="blue"
          animationDelay={0.05}
          itemsPerPage={4}
          onSave={handleTopicsSave}
        />

        <EditableColoredListCard 
          title="Adjectives"
          icon={SparklesIcon}
          items={formValues.adjectives}
          itemKeyPrefix="adjectives"
          colorTheme="purple"
          animationDelay={0.05}
          itemsPerPage={4}
          onSave={handleAdjectivesSave}
        />

        <EditableColoredListCard 
          title="Lore"
          icon={BrainIcon}
          items={formValues.lore}
          itemKeyPrefix="lore"
          colorTheme="orange"
          animationDelay={0.05}
          itemsPerPage={4}
          onSave={handleLoreSave}
        />
      </motion.div>
    </form>
  )
} 