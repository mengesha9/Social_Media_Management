"use client"

import React from "react"

import PreviewInteraction from "./ui/interaction/preview-interaction"
import Card from "../ui/card"
import { motion } from "motion/react"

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
      <Card className="w-full shadow-lg overflow-hidden bg-white">
        <PreviewInteraction />
      </Card>
    </motion.div>
  )
}

export default SectionPreview
