import { Button } from "@/components/ui/button"
import React from "react"

const LandingHero = () => {
  return (
    <>
      <section id="hero-section">
        <div className="mx-auto grid h-screen w-full max-w-screen-2xl grid-cols-3">
          <div className="col-span-2 flex flex-col justify-center">
            <div className="z-10 flex w-fit flex-col gap-8">
              <h1 className="font-display text-4xl lg:text-5xl xl:text-6xl">
                Your AI clone for <br />
                social media.
              </h1>
              <h2 className="text-muted-foreground max-w-xl">
                Boost your social media presence with Squib's AI Agents. Our AI
                engineers build you a custom 1:1 digital twin that automates
                brand growth and engagement on social media.
              </h2>
              <div className="mt-2 flex gap-4">
                <Button variant="primary" hoverArrow>
                  Deploy your agent now
                </Button>
                <Button variant="outline">Learn more</Button>
              </div>
              <div className="mt-16 flex items-center gap-8">
                <div className="flex flex-col items-center gap-2">
                  <h3 className="font-display text-3xl">100,000+</h3>
                  <span className="text-muted-foreground text-[15px]">
                    Posts analyzed
                  </span>
                </div>
                <div className="bg-border h-12 w-0.5" />
                <div className="flex flex-col items-center gap-2">
                  <h3 className="font-display text-3xl">$2.5M</h3>
                  <span className="text-muted-foreground text-[15px]">
                    In pipeline value
                  </span>
                </div>
                <div className="bg-border h-12 w-0.5" />
                <div className="flex flex-col items-center gap-2">
                  <h3 className="font-display text-3xl">6 to 1,600</h3>
                  <span className="text-muted-foreground text-[15px]">
                    Followers in three weeks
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
