"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"

export default function SectionCTA() {
  const router = useRouter()
  
  return (
    <>
      <section className="mx-auto px-6 py-8 sm:py-16 relative max-w-5xl text-center sm:mb-0 sm:pb-0 md:max-w-7xl">
        <h2 className="text-4xl font-medium tracking-tight sm:text-6xl md:text-6xl">
          Agency client management reimagined.<br />Available today.
        </h2>
        <div className="my-6 mb-12 flex flex-col justify-center gap-4 sm:flex-row">
          <Button 
            variant="primary" 
            size="lg" 
            hoverArrow
            onClick={() => router.push("/accounts/sign-up")}
          >
            Get Started
          </Button>
          <Button 
            variant="outline" 
            size="lg" 
            hoverArrow
            onClick={() => router.push("/contact")}
          >
            Book Demo
          </Button>
        </div>
      </section>
      
      {/* Squib Labs outline text */}
      <div className="relative w-full h-[5rem] md:h-[12rem] lg:h-[16rem] -mb-[2rem] md:-mb-[6rem] lg:-mb-[8rem] overflow-hidden">
        <div className="absolute inset-0">
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "linear",
              repeatType: "loop"
            }}
            className="absolute top-0 flex whitespace-nowrap will-change-transform"
          >
            <span className="text-[6rem] md:text-[16rem] lg:text-[20rem] font-bold tracking-tight select-none px-8"
              style={{
                WebkitTextStroke: "2px rgba(255, 255, 255, 0.1)",
                WebkitTextFillColor: "transparent",
                color: "transparent"
              }}
            >
              Squib Labs
            </span>
            <span className="text-[6rem] md:text-[16rem] lg:text-[20rem] font-bold tracking-tight select-none px-8"
              style={{
                WebkitTextStroke: "2px rgba(255, 255, 255, 0.1)",
                WebkitTextFillColor: "transparent",
                color: "transparent"
              }}
            >
              Squib Labs
            </span>
          </motion.div>
        </div>
      </div>
    </>
  )
}