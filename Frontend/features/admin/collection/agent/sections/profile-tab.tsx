import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { HashIcon, SparklesIcon, UserIcon } from "lucide-react"
import ColoredListCard from "../ui/colored-list-card"
import SystemPromptCard from "../ui/system-prompt-card"

export default function ProfileTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  // Helper function to convert bio to string array
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    return Array.isArray(bio) ? bio : [bio]
  }

  const bioItems = getBioArray(agent.bio)

  return (
    <div className="space-y-4">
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
        <SystemPromptCard system={agent.system} />
        
        <ColoredListCard 
          title="Biography"
          icon={UserIcon}
          items={bioItems}
          itemKeyPrefix="bio"
          colorTheme="green"
          animationDelay={0.1}
          itemsPerPage={4}
        />

        <ColoredListCard 
          title="Topics"
          icon={HashIcon}
          items={agent.topics || []}
          itemKeyPrefix="topic"
          colorTheme="blue"
          animationDelay={0.05}
          itemsPerPage={4}
        />

        <ColoredListCard 
          title="Adjectives"
          icon={SparklesIcon}
          items={agent.adjectives || []}
          itemKeyPrefix="adj"
          colorTheme="purple"
          animationDelay={0.05}
          itemsPerPage={4}
        />
      </motion.div>
    </div>
  )
}
