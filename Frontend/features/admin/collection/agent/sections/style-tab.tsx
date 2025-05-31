import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { MessageSquareIcon, PaletteIcon, PenToolIcon } from "lucide-react"
import ColoredListCard from "../ui/colored-list-card"

export default function StyleTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  return (
    <div className="space-y-4">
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
        {agent.style?.all && agent.style.all.length > 0 && (
          <ColoredListCard 
            title="General Style"
            icon={PaletteIcon}
            items={agent.style.all}
            itemKeyPrefix="style-all"
            colorTheme="blue"
            animationDelay={0.05}
            itemsPerPage={4}
          />
        )}

        {agent.style?.chat && agent.style.chat.length > 0 && (
          <ColoredListCard 
            title="Chat Style"
            icon={MessageSquareIcon}
            items={agent.style.chat}
            itemKeyPrefix="style-chat"
            colorTheme="green"
            animationDelay={0.05}
            itemsPerPage={4}
          />
        )}

        {agent.style?.post && agent.style.post.length > 0 && (
          <ColoredListCard 
            title="Post Style"
            icon={PenToolIcon}
            items={agent.style.post}
            itemKeyPrefix="style-post"
            colorTheme="purple"
            animationDelay={0.05}
            itemsPerPage={4}
          />
        )}
      </motion.div>
    </div>
  )
}
