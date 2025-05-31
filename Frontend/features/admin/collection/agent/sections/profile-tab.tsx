import { Badge } from "@/components/ui/badge"
import { elizaAgentTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { motion } from "framer-motion"
import { BrainIcon, HashIcon, SparklesIcon, UserIcon } from "lucide-react"

export default function ProfileTab({
  agent,
}: {
  agent: InferSelectModel<typeof elizaAgentTable>
}) {
  const getBioArray = (bio: string | string[] | null | undefined): string[] => {
    if (!bio) return []
    return Array.isArray(bio) ? bio : [bio]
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
        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <BrainIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">System Prompt</p>
            </div>
          </div>
          <div>
            <p className="bg-muted rounded-lg p-4 text-sm whitespace-pre-wrap">
              {agent.system}
            </p>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <UserIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Bio</p>
            </div>
          </div>
          <div>
            <ul className="space-y-2">
              {getBioArray(agent.bio).map((item: string, index: number) => (
                <motion.li 
                  key={`bio-${index}-${item?.substring(0, 10) || 'empty'}`} 
                  className="flex items-start gap-2"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ x: 2 }}
                >
                  <span className="bg-primary mt-1 block h-1.5 w-1.5 rounded-full" />
                  <span className="text-sm">{item}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <HashIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Topics</p>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {agent.topics?.map((topic, index) => (
                <motion.div
                  key={`topic-${index}-${topic || 'empty'}`}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ 
                    delay: index * 0.05,
                    type: "spring",
                    stiffness: 500,
                    damping: 25
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Badge variant="secondary">
                    {topic}
                  </Badge>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        <motion.div 
          className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4"
          variants={{
            hidden: { opacity: 0, scale: 0.8 },
            visible: { 
              opacity: 1, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 300,
                damping: 20
              }
            }
          }}
          whileHover={{ 
            y: -2,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
          }}
        >
          <div className="flex items-center gap-2">
            <motion.div 
              className="flex h-fit w-fit items-center justify-center rounded-lg border border-gray-200 p-2 shadow-sm"
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.2 }}
            >
              <SparklesIcon className="text-muted-foreground h-5 w-5" />
            </motion.div>
            <div>
              <p className="text-muted-foreground text-xs">Adjectives</p>
            </div>
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              {agent.adjectives?.map((adj, index) => (
                <motion.div
                  key={`adj-${index}-${adj || 'empty'}`}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ 
                    delay: index * 0.05,
                    type: "spring",
                    stiffness: 500,
                    damping: 25
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Badge variant="outline">
                    {adj}
                  </Badge>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
