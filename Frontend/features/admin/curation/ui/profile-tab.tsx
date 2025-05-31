import { useCharacter } from "@/context/admin/character-provider"
import { motion } from "framer-motion"
import { AtSignIcon, BrainIcon, GlobeIcon, HashIcon, ServerIcon, SparklesIcon, UserIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import EditableColoredListCard from "./editable-colored-list-card"
import EditableTextField from "./editable-text-field"

interface ProfileFormData {
  name: string
  username: string
  websites: string
  system: string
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
      name: characterData.name || '',
      username: characterData.username || '',
      websites: characterData.websites || '',
      system: characterData.system || '',
      bio: getBioArray(characterData.bio).length > 0 ? getBioArray(characterData.bio) : [''],
      topics: characterData.topics && characterData.topics.length > 0 ? characterData.topics : [''],
      adjectives: characterData.adjectives && characterData.adjectives.length > 0 ? characterData.adjectives : [''],
      lore: characterData.lore && characterData.lore.length > 0 ? characterData.lore : [''],
    }
  })

  // Watch for form value changes
  const formValues = watch()

  // Handle text field saves
  const handleNameSave = (value: string) => {
    setValue('name', value)
    updateField('name', value)
  }

  const handleUsernameSave = (value: string) => {
    setValue('username', value)
    updateField('username', value)
  }

  const handleWebsitesSave = (value: string) => {
    setValue('websites', value)
    updateField('websites', value)
  }

  const handleSystemSave = (value: string) => {
    setValue('system', value)
    updateField('system', value)
  }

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
        className="space-y-4"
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
        {/* Text fields section */}
        <div className="grid gap-4 md:grid-cols-2">
          <EditableTextField
            title="Character Name"
            icon={UserIcon}
            value={formValues.name}
            placeholder="Enter character name"
            animationDelay={0}
            onSave={handleNameSave}
          />
          
          <EditableTextField
            title="Username"
            icon={AtSignIcon}
            value={formValues.username}
            placeholder="Enter username"
            animationDelay={0.05}
            onSave={handleUsernameSave}
          />
          
          <EditableTextField
            title="Websites"
            icon={GlobeIcon}
            value={formValues.websites}
            placeholder="Enter websites (comma separated)"
            animationDelay={0.1}
            onSave={handleWebsitesSave}
          />
          
          <EditableTextField
            title="System"
            icon={ServerIcon}
            value={formValues.system}
            placeholder="Enter system message"
            animationDelay={0.15}
            onSave={handleSystemSave}
          />
        </div>

        {/* Array fields section */}
        <div className="grid gap-4 md:grid-cols-2">
          <EditableColoredListCard 
            title="Biography"
            icon={UserIcon}
            items={formValues.bio}
            itemKeyPrefix="bio"
            colorTheme="green"
            animationDelay={0.2}
            itemsPerPage={4}
            onSave={handleBioSave}
          />

          <EditableColoredListCard 
            title="Topics"
            icon={HashIcon}
            items={formValues.topics}
            itemKeyPrefix="topics"
            colorTheme="blue"
            animationDelay={0.25}
            itemsPerPage={4}
            onSave={handleTopicsSave}
          />

          <EditableColoredListCard 
            title="Adjectives"
            icon={SparklesIcon}
            items={formValues.adjectives}
            itemKeyPrefix="adjectives"
            colorTheme="purple"
            animationDelay={0.3}
            itemsPerPage={4}
            onSave={handleAdjectivesSave}
          />

          <EditableColoredListCard 
            title="Lore"
            icon={BrainIcon}
            items={formValues.lore}
            itemKeyPrefix="lore"
            colorTheme="orange"
            animationDelay={0.35}
            itemsPerPage={4}
            onSave={handleLoreSave}
          />
        </div>
      </motion.div>
    </form>
  )
} 