import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import React from "react"
import DnaEffect from "./dna/DnaBackground"

const LandingHero = () => {
  return (
    <>
      <DnaEffect className="fixed top-0 left-0 -z-10 h-full w-full" />
      <section
        id="hero-section"
        className="relative z-10 px-4 lg:px-8 xl:px-12"
      >
        <div className="mx-auto flex h-screen w-full max-w-screen-2xl md:items-center">
          <div className="flex flex-col max-md:pt-36 md:justify-center">
            <div className="z-10 flex w-fit flex-col gap-4 md:gap-8">
              <h1 className="font-display text-5xl tracking-[-0.01em] md:text-6xl">
                Your AI clone for <br />
                social media.
              </h1>
              <h2 className="text-muted-foreground max-w-xl pr-6">
                Boost your social media presence with Squib's AI Agents. Our AI
                engineers build you a custom 1:1 digital twin that automates
                brand growth and engagement on social media.
              </h2>
              <div className="mt-2 flex gap-2 md:gap-4">
                <Button variant="primary" hoverArrow>
                  Deploy your agent
                </Button>
                <Button variant="outline">Learn more</Button>
              </div>
              <div className="bg-accent/50 mt-16 flex w-fit gap-2 rounded-lg border px-6 py-3 backdrop-blur-[6px] max-sm:flex-col sm:items-center sm:gap-6">
                <div className="flex flex-col sm:items-center">
                  <h3 className="font-display text-2xl">100,000+</h3>
                  <span className="text-muted-foreground text-sm md:text-[15px]">
                    Posts analyzed
                  </span>
                </div>
                <div className="bg-border h-0.5 w-24 sm:h-12 sm:w-0.5" />
                <div className="flex flex-col sm:items-center">
                  <h3 className="font-display text-2xl">$2.5M</h3>
                  <span className="text-muted-foreground text-sm md:text-[15px]">
                    In pipeline value
                  </span>
                </div>
                <div className="bg-border h-0.5 w-24 sm:h-12 sm:w-0.5" />
                <div className="flex flex-col sm:items-center">
                  <h3 className="font-display flex items-center gap-1.5 text-2xl">
                    6 <ArrowRight className="h-4 w-4" /> 1,600
                  </h3>
                  <span className="text-muted-foreground text-sm md:text-[15px]">
                    Followers in 3 weeks
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default LandingHero
