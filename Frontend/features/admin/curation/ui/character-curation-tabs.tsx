import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { BrainIcon, HashIcon, MessageSquareIcon, PaletteIcon, SparklesIcon, UserIcon } from "lucide-react"
import EditableColoredListCard from "./editable-colored-list-card"
import EditableMessageExamplesCard from "./editable-message-examples-card"

type MessageExample = {
  user: string
  content: { text: string } | Record<string, unknown>
}

type Character = InferSelectModel<typeof charactersTable>

interface CharacterCurationTabsProps {
  characterData: Character
  onBioSave: (items: string[]) => void
  onTopicsSave: (items: string[]) => void
  onAdjectivesSave: (items: string[]) => void
  onLoreSave: (items: string[]) => void
  onKnowledgeSave: (items: string[]) => void
  onPostExamplesSave: (items: string[]) => void
  onMessageExamplesSave: (conversations: MessageExample[][]) => void
  onStyleSave: (type: string) => (items: string[]) => void
}

export default function CharacterCurationTabs({
  characterData,
  onBioSave,
  onTopicsSave,
  onAdjectivesSave,
  onLoreSave,
  onKnowledgeSave,
  onPostExamplesSave,
  onMessageExamplesSave,
  onStyleSave,
}: CharacterCurationTabsProps) {
  // Convert bio to array format
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    if (Array.isArray(bio)) return bio
    if (typeof bio === 'string') return [bio]
    return []
  }

  return (
    <Tabs defaultValue="profile" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="profile" className="flex items-center gap-2">
          <UserIcon className="h-4 w-4" />
          Profile
        </TabsTrigger>
        <TabsTrigger value="behavior" className="flex items-center gap-2">
          <BrainIcon className="h-4 w-4" />
          Behavior
        </TabsTrigger>
        <TabsTrigger value="style" className="flex items-center gap-2">
          <PaletteIcon className="h-4 w-4" />
          Style
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile" className="mt-6">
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
            items={getBioArray(characterData.bio)}
            itemKeyPrefix="bio"
            colorTheme="green"
            animationDelay={0.1}
            itemsPerPage={4}
            onSave={onBioSave}
          />

          <EditableColoredListCard 
            title="Topics"
            icon={HashIcon}
            items={characterData.topics || []}
            itemKeyPrefix="topics"
            colorTheme="blue"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={onTopicsSave}
          />

          <EditableColoredListCard 
            title="Adjectives"
            icon={SparklesIcon}
            items={characterData.adjectives || []}
            itemKeyPrefix="adjectives"
            colorTheme="purple"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={onAdjectivesSave}
          />

          <EditableColoredListCard 
            title="Lore"
            icon={BrainIcon}
            items={characterData.lore || []}
            itemKeyPrefix="lore"
            colorTheme="orange"
            animationDelay={0.05}
            itemsPerPage={4}
            onSave={onLoreSave}
          />
        </motion.div>
      </TabsContent>

      <TabsContent value="behavior" className="mt-6">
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
            messageExamples={characterData.messageExamples}
            onSave={onMessageExamplesSave}
          />

          <EditableColoredListCard 
            title="Post Examples"
            icon={MessageSquareIcon}
            items={characterData.postExamples || []}
            itemKeyPrefix="post"
            colorTheme="green"
            animationDelay={0.1}
            itemsPerPage={4}
            onSave={onPostExamplesSave}
          />

          <EditableColoredListCard 
            title="Knowledge Base"
            icon={BrainIcon}
            items={characterData.knowledge || []}
            itemKeyPrefix="knowledge"
            colorTheme="blue"
            badgePrefix="K"
            animationDelay={0.05}
            fullWidth={true}
            itemsPerPage={6}
            onSave={onKnowledgeSave}
          />
        </motion.div>
      </TabsContent>

      <TabsContent value="style" className="mt-6">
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
          {characterData.style?.all && (
            <EditableColoredListCard 
              title="General Style"
              icon={PaletteIcon}
              items={characterData.style.all}
              itemKeyPrefix="style-all"
              colorTheme="blue"
              animationDelay={0.05}
              itemsPerPage={4}
              onSave={onStyleSave('all')}
            />
          )}

          {characterData.style?.chat && (
            <EditableColoredListCard 
              title="Chat Style"
              icon={MessageSquareIcon}
              items={characterData.style.chat}
              itemKeyPrefix="style-chat"
              colorTheme="green"
              animationDelay={0.05}
              itemsPerPage={4}
              onSave={onStyleSave('chat')}
            />
          )}

          {characterData.style?.post && (
            <EditableColoredListCard 
              title="Post Style"
              icon={PaletteIcon}
              items={characterData.style.post}
              itemKeyPrefix="style-post"
              colorTheme="purple"
              animationDelay={0.05}
              itemsPerPage={4}
              onSave={onStyleSave('post')}
            />
          )}
        </motion.div>
      </TabsContent>
    </Tabs>
  )
} 