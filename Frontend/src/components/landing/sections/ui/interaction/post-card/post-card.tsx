import React from "react"
import CardAvatar from "./card/card-avatar"
import CardContent from "./card/card-content"
import { InteractionContent } from "../preview-interaction"
import { motion } from "motion/react"

const PostCard = (
  props: InteractionContent & { onAccept: () => void; onReject: () => void }
) => {
  if (props.id === 1) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10, height: 0 }}
        animate={{ opacity: 1, y: 0, height: "fit-content" }}
        transition={{ duration: 0.5, delay: 1.2 }}
        className="flex flex-row gap-4"
      >
        <CardAvatar />
        <CardContent {...props} />
      </motion.div>
    )
  }

  return (
    <div className="flex flex-row gap-4">
      <CardAvatar />
      <CardContent {...props} />
    </div>
  )
}

export default PostCard
