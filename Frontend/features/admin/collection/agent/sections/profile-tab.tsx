import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { HashIcon, SparklesIcon } from "lucide-react"
import BiographyCard from "../ui/biography-card"
import NumberedListCard from "../ui/numbered-list-card"
import SystemPromptCard from "../ui/system-prompt-card"

export default function ProfileTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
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
        
        <BiographyCard bio={agent.bio} />

        <NumberedListCard 
          title="Topics"
          icon={HashIcon}
          items={agent.topics || []}
          itemKeyPrefix="topic"
          animationDelay={0.05}
        />

        <NumberedListCard 
          title="Adjectives"
          icon={SparklesIcon}
          items={agent.adjectives || []}
          itemKeyPrefix="adj"
          animationDelay={0.05}
        />
      </motion.div>
    </div>
  )
}
