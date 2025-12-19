"use client"

import { Button } from "@/components/ui/button"
import { motion } from "motion/react"
import { useRouter } from "next/navigation"

export default function SectionCTA() {
  const router = useRouter()

  return (
    <>
      <section className="relative mx-auto max-w-5xl px-6 py-8 text-center sm:mb-0 sm:py-16 sm:pb-0 md:max-w-7xl">
        <h2 className="text-foreground text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
          Agency client management reimagined.
          <br />
          Available today.
        </h2>
        <div className="my-6 mb-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button
            variant="primary"
            size="lg"
            hoverArrow
            onClick={() => router.push("/accounts/sign-up")}
          >
            Get Started
          </Button>
          <Button variant="outline" size="lg" hoverArrow onClick={() => router.push("/contact")}>
            Book Demo
          </Button>
        </div>
      </section>

      {/* Squib Labs outline text */}
      <div className="relative -mb-[2rem] h-[5rem] w-full overflow-hidden md:-mb-[6rem] md:h-[12rem] lg:-mb-[8rem] lg:h-[16rem]">
        <div className="absolute inset-0">
          <motion.div
            initial={{ x: "0%" }}
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              duration: 20,
              repeat: Infinity,
              ease: "linear",
              repeatType: "loop",
            }}
            className="absolute top-0 flex whitespace-nowrap will-change-transform"
          >
            <span
              className="px-8 text-[6rem] font-bold tracking-tight select-none md:text-[16rem] lg:text-[20rem]"
              style={{
                WebkitTextStroke: "2px rgba(255, 255, 255, 0.1)",
                WebkitTextFillColor: "transparent",
                color: "transparent",
              }}
            >
              Squib Labs
            </span>
            <span
              className="px-8 text-[6rem] font-bold tracking-tight select-none md:text-[16rem] lg:text-[20rem]"
              style={{
                WebkitTextStroke: "2px rgba(255, 255, 255, 0.1)",
                WebkitTextFillColor: "transparent",
                color: "transparent",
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
