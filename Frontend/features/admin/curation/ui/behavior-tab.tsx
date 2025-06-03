import { useCharacter } from "@/context/admin/character-provider"
import { motion } from "framer-motion"
import { BrainIcon, MessageSquareIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import EditableColoredListCard from "./editable-colored-list-card"
import EditableMessageExamplesCard from "./editable-message-examples-card"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

interface BehaviorFormData {
  messageExamples: MessageExample[][]
  postExamples: string[]
  knowledge: string[]
}

export default function BehaviorTab() {
  const { characterData, updateField } = useCharacter()

  const { watch, setValue } = useForm<BehaviorFormData>({
    defaultValues: {
      messageExamples: characterData.messageExamples && characterData.messageExamples.length > 0 
        ? characterData.messageExamples 
        : [[{ user: '', content: { text: '' } }]],
      postExamples: characterData.postExamples && characterData.postExamples.length > 0 
        ? characterData.postExamples 
        : [''],
      knowledge: characterData.knowledge && characterData.knowledge.length > 0 
        ? characterData.knowledge 
        : [''],
    }
  })

  // Watch for form value changes
  const formValues = watch()

  // Handle save with form values
  const handleMessageExamplesSave = (conversations: MessageExample[][]) => {
    setValue('messageExamples', conversations)
    updateField('messageExamples', conversations as unknown as typeof characterData.messageExamples)
  }

  const handlePostExamplesSave = (items: string[]) => {
    setValue('postExamples', items)
    updateField('postExamples', items)
  }

  const handleKnowledgeSave = (items: string[]) => {
    setValue('knowledge', items)
    updateField('knowledge', items)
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
        <EditableMessageExamplesCard 
          messageExamples={formValues.messageExamples}
          onSave={handleMessageExamplesSave}
        />

        <EditableColoredListCard 
          title="Post Examples"
          icon={MessageSquareIcon}
          items={formValues.postExamples}
          itemKeyPrefix="post"
          colorTheme="green"
          animationDelay={0.1}
          itemsPerPage={4}
          onSave={handlePostExamplesSave}
        />

        <EditableColoredListCard 
          title="Knowledge Base"
          icon={BrainIcon}
          items={formValues.knowledge}
          itemKeyPrefix="knowledge"
          colorTheme="blue"
          badgePrefix="K"
          animationDelay={0.05}
          fullWidth={true}
          itemsPerPage={6}
          onSave={handleKnowledgeSave}
        />
      </motion.div>
    </form>
  )
} 