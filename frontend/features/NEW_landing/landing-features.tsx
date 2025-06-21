import React from "react"
// import SquibDiffChart from "./features/squib-diff-chart"
import BehaviorSliders from "./features/behavior-sliders"
import CubeChart from "./features/cube-chart"

export default function LandingFeatures() {
  return (
    <section
      id="features"
      style={{
        boxShadow: "0 0 10px -2px var(--tw-shadow-color)",
      }}
      className="bg-background-secondary min-h-screen px-4 py-16 shadow-black/25 lg:px-8 xl:px-12"
    >
      <div className="flex flex-col items-center gap-1">
        <h2 className="text-primary text-center">
          Everything Your Brand Needs
        </h2>
        <h1 className="font-display max-w-lg text-center text-4xl font-medium">
          Custom Built Digital Twins
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-center text-lg">
          Launch agents that grow your brand autonomously
        </p>
      </div>

      <div className="mx-auto mt-16 grid w-full max-w-screen-xl grid-cols-3 gap-4">
        {/* <SquibDiffChart /> */}
        <CubeChart />
        <BehaviorSliders />

        <div className="h-full w-full rounded-lg border"></div>
        <div className="h-full w-full rounded-lg border"></div>
      </div>
    </section>
  )
}
