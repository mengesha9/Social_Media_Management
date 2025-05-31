import { Badge } from "@/components/ui/badge"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { BookOpenIcon, MessageSquareIcon } from "lucide-react"
import ColoredListCard from "../ui/colored-list-card"
import MessageExamplesCard from "../ui/message-examples-card"

export default function BehaviorTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const renderKnowledgeItem = (
    item: string | { path: string; shared?: boolean }
  ) => {
    if (typeof item === "string") {
      return item
    }
    return (
      <span className="flex items-center gap-1">
        {item.path}
        {item.shared && (
          <Badge variant="outline" className="ml-1 text-xs">
            Shared
          </Badge>
        )}
      </span>
    )
  }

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
        <MessageExamplesCard messageExamples={agent.messageExamples} />

        <ColoredListCard 
          title="Post Examples"
          icon={MessageSquareIcon}
          items={agent.postExamples || []}
          itemKeyPrefix="post"
          colorTheme="green"
          animationDelay={0.1}
          itemsPerPage={4}
        />

        <ColoredListCard 
          title="Knowledge Base"
          icon={BookOpenIcon}
          items={agent.knowledge || []}
          itemKeyPrefix="knowledge"
          colorTheme="blue"
          badgePrefix="K"
          animationDelay={0.05}
          renderItem={(item) => renderKnowledgeItem(item as string | { path: string; shared?: boolean })}
          fullWidth={true}
          itemsPerPage={6}
        />
      </motion.div>
    </div>
  )
}
