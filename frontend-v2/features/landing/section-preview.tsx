"use client"

import React from "react"

import PreviewInteraction from "./ui/preview-interaction"
import { motion } from "motion/react"
import { Card } from "@/components/ui/card"

interface SectionPreviewProps {
  className?: string
}

const SectionPreview: React.FC<SectionPreviewProps> = ({ className = "" }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, delay: 0.3 },
      }}
      className={`w-full ${className}`}
    >
      <Card className="bg-background w-full overflow-hidden p-6 pb-8 shadow-lg">
        <PreviewInteraction />
      </Card>
    </motion.div>
  )
}

export default SectionPreview
