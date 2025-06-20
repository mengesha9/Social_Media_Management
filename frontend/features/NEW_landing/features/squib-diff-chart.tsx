"use client"
import HoverArrow from "@/components/custom/hover-arrow"
import { Button } from "@/components/ui/button"
import { PresentationChartLineIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import React, { useState } from "react"

const purplePoints: [number, number][] = [
  [95, 22],
  [80, 28],
  [65, 32],
  [50, 37],
  [35, 41],
  [20, 47],
  [5, 54],
]

const grayPoints: [number, number][] = [
  [95, 6],
  [80, 11],
  [65, 13],
  [50, 14],
  [35, 12],
  [20, 14],
  [5, 16],
]

const hoveredPurplePoints: [number, number][] = [
  [95, 42],
  [80, 56],
  [65, 66],
  [50, 71],
  [35, 79],
  [20, 86],
  [5, 99],
] as const

const hoveredGrayPoints: [number, number][] = [
  [95, 5],
  [80, 7],
  [65, 10],
  [50, 9],
  [35, 8],
  [20, 10],
  [5, 11],
]
// random number between 0 and 1
const rnb = (min: number, max: number) => Math.random() * (max - min) + min

const rectGenerationSeed = Array.from({ length: 20 }).map((_, i) => {
  const startingTranslateX = rnb(-50, 50)
  const startingTranslateY = rnb(-50, 50)
  const startingScaleX = rnb(0.5, 1.1)
  const startingScaleY = rnb(0.5, 1.1)

  return {
    color: `hsl(${rnb(230, 315)}, ${rnb(50, 90)}%, ${rnb(25, 75)}%)`,
    x: rnb(-25, 75),
    y: rnb(-25, 50),
    width: rnb(40, 60),
    height: rnb(40, 60),
    rx: rnb(8, 15),
    dur: rnb(6, 12),
    translate: `${startingTranslateX} ${startingTranslateY}; ${rnb(-50, 50)} ${rnb(-50, 50)}; ${rnb(-50, 50)} ${rnb(-50, 50)}; ${rnb(-50, 50)} ${rnb(-50, 50)}; ${startingTranslateX} ${startingTranslateY}`,
    scale: `${startingScaleX} ${startingScaleY}; ${rnb(0.5, 1.1)} ${rnb(0.5, 1.1)}; ${rnb(0.5, 1.1)} ${rnb(0.5, 1.1)}; ${rnb(0.5, 1.1)} ${rnb(0.5, 1.1)}; ${startingScaleX} ${startingScaleY}`,
  }
})
const getFilledAreaPath = (points: [number, number][]): string => {
  if (points.length === 0) return ""

  const [firstX] = points[0]
  const [lastX] = points[points.length - 1]

  const pathPoints = points.map(([x, y]) => `${x},${y}`).join(" L ")
  return `M ${pathPoints} L ${lastX},0 L ${firstX},0 Z`
}

const getLinePath = (points: [number, number][]): string => {
  if (points.length === 0) return ""

  const pathPoints = points.map(([x, y]) => `${x},${y}`).join(" L ")
  return `M ${pathPoints}`
}

export default function SquibDiffChart() {
  const [isHovered, setIsHovered] = useState(false)

  const currentPurplePoints = isHovered ? hoveredPurplePoints : purplePoints
  const currentGrayPoints = isHovered ? hoveredGrayPoints : grayPoints

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`row-span-2 h-full w-full rounded-lg border p-4 transition-shadow duration-200 ${isHovered ? "shadow-md" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PresentationChartLineIcon className="h-6 w-6" />
          <h4 className="text-xl font-medium">The Squib difference</h4>
        </div>

        <Link
          href="/"
          className={`${isHovered ? "translate-x-0 opacity-100" : "translate-y-1 opacity-0"} text-primary group flex items-center gap-2 px-2 py-1 text-sm font-medium transition-all duration-200`}
        >
          Get Started <HoverArrow />
        </Link>
      </div>
      <p className="text-muted-foreground mt-2 text-sm">
        Automate your presence with agents that sound like you and grow your
        brand effortlessly. Hands-free posting, replying, and engagement.
      </p>

      <div className="pointer-events-none -mx-4">
        <div className="w-full">
          <svg viewBox="0 0 100 110" className="rotate-180">
            {/* horizontal grid lines */}

            <path
              d="M 5 0 L 95 0"
              className={`opacity-5 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms 0ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 10 L 95 10"
              className={`opacity-10 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms 0ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 20 L 95 20"
              className={`opacity-15 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms 0ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 30 L 95 30"
              className={`opacity-20 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms 0ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 40 L 95 40"
              className={`opacity-25 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 30 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 50 L 95 50"
              className={`opacity-30 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 60 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 60 L 95 60"
              className={`opacity-25 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 90 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 70 L 95 70"
              className={`opacity-20 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 120 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 80 L 95 80"
              className={`opacity-15 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 150 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 90 L 95 90"
              className={`opacity-10 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 180 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <path
              d="M 5 100 L 95 100"
              className={`opacity-5 ${isHovered ? "stroke-primary" : "stroke-muted"}`}
              style={{
                transition: `stroke 200ms ${isHovered ? 210 : 0}ms cubic-bezier(0.25, 1, 0.5, 1)`,
              }}
              strokeWidth="0.5"
            />

            <defs>
              {/* Original purple gradient */}
              <linearGradient
                id="purpleGradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="80%"
              >
                <stop offset="0%" stopColor="rgba(190, 128, 248, 0)" />
                <stop offset="100%" stopColor="rgba(190, 128, 248, 0.5)" />
              </linearGradient>

              {/* Gray gradient */}
              <linearGradient
                id="grayGradient"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="80%"
              >
                <stop offset="0%" stopColor="rgba(207, 207, 207, 0)" />
                <stop offset="100%" stopColor="rgba(207, 207, 207, 0.7)" />
              </linearGradient>

              {/* Mesh gradient pattern */}
              <pattern
                id="meshGradient"
                x="0"
                y="0"
                width="100"
                height="110"
                patternUnits="userSpaceOnUse"
              >
                <rect
                  width="100"
                  height="110"
                  className="fill-primary-button-bg"
                />

                {/* Blur filter for mesh effect */}
                <filter id="meshBlur" x="0" y="0" width="100" height="110">
                  <feGaussianBlur stdDeviation="5" />
                </filter>

                {/* Noise filter */}

                <g filter="url(#meshBlur)">
                  {rectGenerationSeed.map((rect, i) => {
                    return (
                      <rect
                        suppressHydrationWarning
                        key={`${rect.color}${i}`}
                        fill={rect.color}
                        width={rect.width}
                        height={rect.height}
                        x={rect.x}
                        y={rect.y}
                        rx={rect.rx}
                      >
                        <animateTransform
                          suppressHydrationWarning
                          attributeName="transform"
                          type="translate"
                          values={rect.translate}
                          dur={`${rect.dur}s`}
                          repeatCount="indefinite"
                          keySplines="0.65, 0, 0.35, 1"
                        />
                        <animateTransform
                          suppressHydrationWarning
                          attributeName="transform"
                          type="scale"
                          values={rect.scale}
                          dur={`${rect.dur}s`}
                          repeatCount="indefinite"
                          keySplines="0.65, 0, 0.35, 1"
                        />
                      </rect>
                    )
                  })}
                </g>
              </pattern>

              {/* Opacity mask for fade effect */}
              <linearGradient
                id="fadeBottomMask"
                x1="0%"
                y1="15%"
                x2="0%"
                y2="90%"
              >
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="100%" stopColor="white" stopOpacity="1" />
              </linearGradient>

              <mask id="bottomFadeMask">
                <rect width="100" height="100" fill="url(#fadeBottomMask)" />
              </mask>
            </defs>

            {/* Purple series */}
            <g>
              <clipPath id="chartClipPath">
                <rect width="90" height="110" x="5" y="0" />
              </clipPath>
              {/* Original filled area */}
              <filter id="purpleDropShadow">
                <feDropShadow
                  dx="0"
                  dy="2"
                  stdDeviation="3"
                  floodColor="#9500ff"
                />
              </filter>
              <g clipPath="url(#chartClipPath)">
                <path
                  d={getFilledAreaPath(currentPurplePoints)}
                  fill="url(#purpleGradient)"
                  style={{
                    filter: "url(#purpleDropShadow)",
                    opacity: isHovered ? 1 : 0,
                    transition:
                      "d 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                  }}
                />
              </g>
              <path
                d={getFilledAreaPath(currentPurplePoints)}
                fill="url(#purpleGradient)"
                style={{
                  opacity: isHovered ? 0 : 1,
                  transition:
                    "d 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                }}
              />

              {/* Mesh gradient overlay */}
              <path
                d={getFilledAreaPath(currentPurplePoints)}
                fill="url(#meshGradient)"
                mask="url(#bottomFadeMask)"
                style={{
                  opacity: isHovered ? 1 : 0,
                  transition:
                    "d 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                  mixBlendMode: "screen",
                }}
              />

              {/* Line stroke */}
              <path
                d={getLinePath(currentPurplePoints)}
                fill="none"
                className="stroke-primary"
                strokeWidth="0.5"
                style={{
                  transition: "d 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                }}
              />

              {/* Points */}
              {currentPurplePoints.map(([x, y], i) => (
                <circle
                  key={`purple-circle-${i}`}
                  cx={x}
                  cy={y}
                  r="1.5"
                  className="stroke-primary fill-primary-button-bg"
                  fill="#e3e3e3"
                  strokeWidth="0.75"
                  style={{
                    transition:
                      "cx 500ms cubic-bezier(0.25, 1, 0.5, 1), cy 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                  }}
                />
              ))}
            </g>

            {/* Gray series */}
            <g>
              {/* Filled area */}
              <path
                d={getFilledAreaPath(currentGrayPoints)}
                fill="url(#grayGradient)"
                style={{
                  opacity: isHovered ? 0.5 : 1,
                  transition:
                    "d 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                }}
              />

              {/* Line stroke */}
              <path
                d={getLinePath(currentGrayPoints)}
                fill="none"
                stroke="#cfcfcf"
                strokeWidth="0.5"
                style={{
                  opacity: isHovered ? 0.5 : 1,
                  transition:
                    "d 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                }}
              />

              {/* Points */}
              {currentGrayPoints.map(([x, y], i) => (
                <circle
                  key={`gray-circle-${i}`}
                  cx={x}
                  cy={y}
                  r="1.5"
                  stroke="#cfcfcf"
                  fill="#e3e3e3"
                  strokeWidth="0.75"
                  style={{
                    opacity: isHovered ? 0.5 : 1,
                    transition:
                      "cx 500ms cubic-bezier(0.25, 1, 0.5, 1), cy 500ms cubic-bezier(0.25, 1, 0.5, 1), opacity 500ms cubic-bezier(0.25, 1, 0.5, 1)",
                  }}
                />
              ))}
            </g>
          </svg>
        </div>
      </div>
    </div>
  )
}
