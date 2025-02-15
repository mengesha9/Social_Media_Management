import React from "react"

import { OrbitingCircles } from "@/components/ui/orbiting-circles"

const RadialAnimation = () => {
  return (
    <div className="relative flex h-[400px] w-full flex-col items-center justify-center overflow-hidden">
      <div className="h-[900px] w-full absolute -top-[500px] left-0">
        <div className="relative flex h-full w-full items-center justify-center">
          <OrbitingCircles iconSize={40} radius={200} reverse speed={3}>
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
          </OrbitingCircles>
          <OrbitingCircles iconSize={30} radius={280} reverse speed={2}>
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
          </OrbitingCircles>
          <OrbitingCircles iconSize={30} radius={360} reverse speed={1}>
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
            <div className="w-2 h-2 bg-white rounded-full border border-gray-300/80" />
          </OrbitingCircles>
        </div>
      </div>
      <div
        className="w-[100px] h-full absolute -top-[30px] left-[43%] translate-x-[-50%] rotate-[20deg] blur-md"
        style={{
          background:
            "radial-gradient(farthest-corner at 50px 20px, rgba(109, 27, 176, 0.4) 0%, rgba(109, 27, 176, 0.3) 20%, rgba(109, 27, 176, 0.2) 40%, rgba(109, 27, 176, 0.1) 50%, rgba(12, 3, 42, 0.05) 70%)",
        }}
      />
      <div
        className="w-[100px] h-full absolute top-0 left-[50%] translate-x-[-50%] blur-md"
        style={{
          background:
            "radial-gradient(farthest-corner at 50px 20px, rgba(109, 27, 176, 0.4) 0%, rgba(109, 27, 176, 0.3) 20%, rgba(109, 27, 176, 0.2) 40%, rgba(109, 27, 176, 0.1) 50%, rgba(12, 3, 42, 0.05) 70%)",
        }}
      />
      <div
        className="w-[100px] h-full absolute -top-[30px] left-[57%] translate-x-[-50%] rotate-[-20deg] blur-md"
        style={{
          background:
            "radial-gradient(farthest-corner at 50px 20px, rgba(109, 27, 176, 0.4) 0%, rgba(109, 27, 176, 0.3) 20%, rgba(109, 27, 176, 0.2) 40%, rgba(109, 27, 176, 0.1) 50%, rgba(12, 3, 42, 0.05) 70%)",
        }}
      />
      <div
        className="w-full h-full absolute bottom-0 left-1/2 -translate-x-[50%] blur-md"
        style={{
          background:
            "radial-gradient(circle at center bottom, rgba(120, 119, 198, 0.6) 0%, rgba(120, 119, 198, 0.3) 20%, rgba(120, 119, 198, 0.1) 30%, rgba(0, 0, 0, 0) 40%)",
        }}
      />
    </div>
  )
}

export default RadialAnimation
