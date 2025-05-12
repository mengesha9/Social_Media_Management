import React from "react"
import { InteractionContent } from "./preview-interaction"
import { motion } from "motion/react"
import Image from "next/image"
import CardContent from "./card/card-content"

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

const CardAvatar = () => {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="h-8 w-8 overflow-hidden rounded-md">
        <Image
          src="/branding/internal/logo.png"
          alt="Preview Interaction"
          width={32}
          height={32}
          className="object-cover"
        />
      </div>
      <div className="bg-border w-px flex-1 rounded-full" />
    </div>
  )
}

export default PostCard
