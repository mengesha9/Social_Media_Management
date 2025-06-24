import React from "react"
import "./cube-chart.css"
import { PresentationChartLineIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import HoverArrow from "@/components/custom/hover-arrow"

export default function CubeChart() {
  return (
    <div className="cube-chart-container group row-span-2 h-full w-full rounded-lg border p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PresentationChartLineIcon className="h-6 w-6" />
          <h4 className="text-xl font-medium">The Squib difference</h4>
        </div>
        <Link
          href="/"
          className="text-primary group/arrow flex translate-y-1 items-center gap-2 px-2 py-1 text-sm font-medium opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
        >
          Get Started <HoverArrow overrideGroupName />
        </Link>
      </div>
      <p className="text-muted-foreground mt-2 text-sm">
        Automate your presence with agents that sound like you and grow your
        brand effortlessly. Hands-free posting, replying, and engagement.
      </p>
      <svg viewBox="0 0 200 200">
        {/* First cube */}
        <path
          className="cube-chart-face-first cube-chart-first-face-top stroke-0"
          d="M 170,100 L 140,85 L 110,100 L 140,115 Z"
          fill="#e2e8f0"
        />
        <path
          className="cube-chart-face-first cube-chart-first-face-left stroke-0"
          d="M 110,100 L 140,115 L 140,145 L 110,130 Z"
          fill="#cbd5e1"
        />
        <path
          className="cube-chart-face-first cube-chart-first-face-right stroke-0"
          d="M 170,100 L 140,115 L 140,145 L 170,130 Z"
          fill="#94a3b8"
        />

        {/* Second cube */}
        <path
          className="cube-chart-face-second cube-chart-second-face-top"
          d="M 130,120 L 100,105 L 70,120 L 100,135 Z"
          fill="#e2e8f0"
        />
        <path
          className="cube-chart-face-second cube-chart-second-face-left stroke-0"
          d="M 70,120 L 100,135 L 100,165 L 70,150 Z"
          fill="#cbd5e1"
        />
        <path
          className="cube-chart-face-second cube-chart-second-face-right stroke-0"
          d="M 130,120 L 100,135 L 100,165 L 130,150 Z"
          fill="#94a3b8"
        />

        {/* Third cube */}
        <path
          className="cube-chart-face-third cube-chart-third-face-top stroke-0"
          d="M 90,140 L 60,125 L 30,140 L 60,155 Z"
          fill="#e2e8f0"
        />
        <path
          className="cube-chart-face-third cube-chart-third-face-left stroke-0"
          d="M 30,140 L 60,155 L 60,185 L 30,170 Z"
          fill="#cbd5e1"
        />
        <path
          className="cube-chart-face-third cube-chart-third-face-right stroke-0"
          d="M 90,140 L 60,155 L 60,185 L 90,170 Z"
          fill="#94a3b8"
        />
      </svg>
    </div>
  )
}
