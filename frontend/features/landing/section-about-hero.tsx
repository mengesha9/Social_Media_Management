"use client"

import { motion } from "motion/react"
import React from "react"

const SectionAboutHero: React.FC = () => {
  return (
    <section className="relative w-full overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-center justify-center gap-4 px-4 pt-16 sm:gap-6 sm:px-6 sm:pt-24 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-center"
        >
          <motion.span 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="text-primary font-medium text-sm sm:text-base inline-block mb-4"
          >
            About Squib Labs
          </motion.span>
          <h1 className="text-foreground text-[clamp(2rem,6vw,4.5rem)] font-medium tracking-tight leading-tight">
            Making Humans
            <br />
            <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
              Omnipresent
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg md:text-xl !leading-7 sm:!leading-8">
            We're building 1:1 psychological replicas of knowledge workers that operate autonomously across digital platforms. 
            Our agents don't just post - they think, reason, and engage exactly like their human counterparts.
          </p>
        </motion.div>
        
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
          className="mt-16 mb-12 w-full"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
            {[
              { value: "74%", label: "Accuracy in behavioral mimicry", sublabel: "targeting 86%+" },
              { value: "200%", label: "Month-over-month growth", sublabel: "accelerating rapidly" },
              { value: "17 Days", label: "From pilot to pipeline", sublabel: "proven results" }
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="group relative overflow-hidden rounded-lg border border-border/50 bg-gradient-to-b from-muted/20 to-muted/10 p-6 backdrop-blur-sm transition-all duration-200 hover:border-primary/30 hover:shadow-lg"
              >
                <div className="relative z-10">
                  <div className="text-3xl font-semibold text-foreground sm:text-4xl">
                    {stat.value}
                  </div>
                  <p className="mt-2 text-sm font-medium text-foreground/80">
                    {stat.label}
                  </p>
                  {stat.sublabel && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {stat.sublabel}
                    </p>
                  )}
                </div>
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl transition-all duration-300 group-hover:bg-primary/20" />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default SectionAboutHero