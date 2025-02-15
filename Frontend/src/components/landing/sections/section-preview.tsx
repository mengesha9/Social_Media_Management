"use client"

import React from "react"

import PreviewInteraction from "./ui/interaction/preview-interaction"
import Card from "../ui/card"
import { motion } from "motion/react"

const SectionPreview = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.5, delay: 1 },
      }}
      className="hidden lg:flex flex-col gap-4 w-full max-w-screen-lg mx-auto px-4 z-10"
    >
      <Card>
        <PreviewInteraction />
      </Card>
    </motion.div>
  )
}

export default SectionPreview
