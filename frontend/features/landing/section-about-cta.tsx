"use client"

import { motion } from "motion/react"
import React from "react"
import { Button } from "@/components/ui/button"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { useRouter } from "next/navigation"

const SectionAboutCTA: React.FC = () => {
  const router = useRouter()

  return (
    <section className="relative w-full py-12 sm:py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/20 via-primary/10 to-background border border-primary/20 p-8 sm:p-12 lg:p-16"
        >
          <div className="relative z-10">
            <h2 className="text-[clamp(1.875rem,5vw,3.75rem)] font-medium tracking-tight text-foreground text-center leading-tight">
              The Game is Changing. Fast.
            </h2>
            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg !leading-7 sm:!leading-8 text-center">
              The question isn't whether digital twins become ubiquitous - it's who builds the platform that makes it possible.
            </p>
            <motion.p 
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              viewport={{ once: true }}
              className="mt-4 text-2xl font-medium bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent sm:text-3xl text-center"
            >
              That's us. Join us.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              viewport={{ once: true }}
              className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row"
            >
              <Button
                variant="primary-dark"
                size="lg"
                className="text-white w-full sm:w-auto px-6 sm:px-8 shadow-lg hover:shadow-xl transition-all"
                onClick={() => router.push("/accounts/sign-up")}
              >
                <span className="font-medium">Create Your Digital Twin</span>
                <ArrowRightIcon className="h-5 w-5 ml-2" />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="bg-accent-background hover:bg-accent border w-full sm:w-auto px-6 sm:px-8 transition-all"
                onClick={() => router.push("/contact")}
              >
                <span className="font-medium">Partner With Us</span>
                <ArrowRightIcon className="h-5 w-5 ml-2" />
              </Button>
            </motion.div>
          </div>
          
          <div className="absolute -right-32 -top-32 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -left-32 -bottom-32 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          viewport={{ once: true }}
          className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-3"
        >
          {[
            {
              label: "Strategic partnerships",
              value: "Industry leaders",
              highlight: true
            },
            {
              label: "Pilot program",
              value: "Exceptional early results"
            },
            {
              label: "Mission-driven team",
              value: "100% equity-aligned"
            }
          ].map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
              viewport={{ once: true }}
              className="text-center p-6 rounded-lg bg-muted/30 border border-border/50 hover:border-primary/30 transition-all"
            >
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className={`mt-1 text-lg font-semibold ${stat.highlight ? 'text-primary' : 'text-foreground'}`}>
                {stat.value}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

export default SectionAboutCTA