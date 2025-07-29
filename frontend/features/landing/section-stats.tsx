"use client"

import React, { memo } from "react"
import { motion } from "motion/react"

const stats = [
  {
    topLine: "100,000+",
    bottomLine: "Posts",
    label: "Analyzed"
  },
  {
    topLine: "$2.5M in",
    bottomLine: "Pipeline",
    label: "Value"
  },
  {
    topLine: "6 to 1,200",
    bottomLine: "Followers",
    label: "in Three Weeks"
  }
]

const SectionStats = memo(function SectionStats() {
  return (
    <section className="pt-8 pb-6 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8 flex justify-center">
      <div className="w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="items-center grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-6 lg:gap-12 justify-center mx-auto">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              viewport={{ once: true, margin: "-50px" }}
              className="text-center"
            >
              <div className="flex flex-col items-center">
                <div className="flex flex-col items-center">
                  <div className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white leading-none">
                    {stat.topLine}
                  </div>
                  <div className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white leading-none mt-0.5 sm:mt-1">
                    {stat.bottomLine}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-white/70 text-center mt-2 sm:mt-3">
                  {stat.label}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
})

SectionStats.displayName = 'SectionStats'

export default SectionStats