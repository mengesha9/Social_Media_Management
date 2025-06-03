"use client"

import { Button } from "@/components/ui/button"
import { motion } from "framer-motion"
import { useEffect, useState } from "react"
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts"

/**
 * Represents a single data point in a personality profile for the radar chart
 */
interface PersonalityDataPoint {
  /** The domain/category name (e.g., "Social (E)", "Cognitive (N)") */
  domain: string
  /** The score value for this domain (0-100) */
  score: number
  /** The maximum possible value for this domain (typically 100) */
  fullMark: number
}

/**
 * Represents a complete personality profile with all data points and styling
 */
export type PersonalityProfile = {
  /** The name/identifier of the personality type (e.g., "ENFP", "ISTJ") */
  name: string
  /** Array of data points for each domain in the personality assessment */
  data: Array<PersonalityDataPoint>
  /** Hex color code for the radar chart line and fill (e.g., "#8b5cf6") */
  color: string
}

/**
 * Props for the RadarChartCard component
 */
interface RadarChartCardProps {
  /** The title displayed in the card header */
  title: string
  /** Primary personality profile data (always displayed) */
  enfpProfile: PersonalityProfile
  /** Secondary personality profile data (shown when comparison is enabled) */
  istjProfile: PersonalityProfile
}

/**
 * Custom hook for responsive design that detects mobile screen sizes
 * Prevents hydration mismatches by using useEffect for window access
 *
 * @returns True if screen width is less than 640px (mobile), false otherwise
 *
 * @example
 * ```tsx
 * const isMobile = useResponsive()
 * const fontSize = isMobile ? 10 : 12
 * ```
 */
function useResponsive() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 640)
    }

    // Check on mount
    checkScreenSize()

    // Add event listener for window resize
    window.addEventListener("resize", checkScreenSize)

    // Cleanup event listener on unmount
    return () => window.removeEventListener("resize", checkScreenSize)
  }, [])

  return isMobile
}

/**
 * RadarChartCard - A responsive, animated radar chart component for displaying personality profiles
 *
 * This component renders a radar chart using Recharts library with the following features:
 * - Displays a primary personality profile (ENFP) by default
 * - Optional comparison mode to overlay a secondary profile (ISTJ)
 * - Responsive design that adapts font sizes and spacing for mobile devices
 * - Smooth animations for chart rendering and profile transitions
 * - Interactive tooltip showing exact percentage values
 * - Customizable colors for each personality profile
 *
 * @component
 * @param props - The component props
 * @param props.title - The title displayed in the card header
 * @param props.enfpProfile - Primary personality profile data
 * @param props.istjProfile - Secondary personality profile for comparison
 *
 * @returns The rendered radar chart card or null if required data is missing
 *
 * @example
 * ```tsx
 * const enfpData: PersonalityProfile = {
 *   name: "ENFP",
 *   data: [
 *     { domain: "Social (E)", score: 85, fullMark: 100 },
 *     { domain: "Cognitive (N)", score: 90, fullMark: 100 },
 *     { domain: "Emotional (F)", score: 80, fullMark: 100 },
 *     { domain: "Flexibility (P)", score: 75, fullMark: 100 },
 *   ],
 *   color: "#8b5cf6"
 * }
 *
 * const istjData: PersonalityProfile = {
 *   name: "ISTJ",
 *   data: [
 *     { domain: "Social (E)", score: 25, fullMark: 100 },
 *     { domain: "Cognitive (N)", score: 30, fullMark: 100 },
 *     { domain: "Emotional (F)", score: 35, fullMark: 100 },
 *     { domain: "Flexibility (P)", score: 20, fullMark: 100 },
 *   ],
 *   color: "#3b82f6"
 * }
 *
 * <RadarChartCard
 *   title="Personality Comparison"
 *   enfpProfile={enfpData}
 *   istjProfile={istjData}
 * />
 * ```
 *
 * @remarks
 * - The component uses Framer Motion for smooth animations
 * - Chart data is automatically prepared by mapping profile data to chart format
 * - Responsive breakpoint is set at 640px (Tailwind's 'sm' breakpoint)
 * - The component gracefully handles missing data by returning null
 * - Comparison mode can be toggled via the "Compare ISTJ" button
 *
 * @see {@link https://recharts.org/en-US/api/RadarChart} Recharts RadarChart documentation
 * @see {@link https://www.framer.com/motion/} Framer Motion documentation
 */
export default function RadarChartCard({
  title = "Domain Radar Chart",
  enfpProfile,
  istjProfile,
}: RadarChartCardProps) {
  // State for toggling comparison view
  const [showComparison, setShowComparison] = useState(false)

  // Responsive hook for mobile-specific styling
  const isMobile = useResponsive()

  // Early return if required data is missing
  if (!enfpProfile || !istjProfile) {
    return null
  }

  // Prepare data for the chart by combining both profiles
  // Only includes ISTJ data when comparison mode is active
  const chartData = enfpProfile.data.map((item, index) => ({
    domain: item.domain,
    ENFP: item.score,
    ...(showComparison && { ISTJ: istjProfile.data[index].score }),
    fullMark: item.fullMark,
  }))

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-gray-200 bg-white">
      <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-100 p-3 sm:p-4">
        <h4 className="text-base font-medium text-gray-900 sm:text-lg">
          {title}
        </h4>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowComparison(!showComparison)}
          className="h-8 px-3 text-xs shadow-none transition-all sm:h-9 sm:px-4 sm:text-sm"
        >
          {showComparison ? "Hide ISTJ" : "Compare ISTJ"}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="w-full flex-1"
        >
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart
              data={chartData}
              margin={{ top: 10, right: 30, bottom: 10, left: 30 }}
            >
              <PolarGrid
                gridType="polygon"
                radialLines={true}
                stroke="#e5e7eb"
                strokeWidth={1}
              />
              <PolarAngleAxis
                dataKey="domain"
                tick={{ fill: "#6b7280", fontSize: isMobile ? 10 : 12 }}
                className="font-medium"
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tickCount={5}
                tick={{ fill: "#9ca3af", fontSize: isMobile ? 8 : 10 }}
              />
              <Radar
                name="ENFP"
                dataKey="ENFP"
                stroke={enfpProfile.color}
                fill={enfpProfile.color}
                fillOpacity={0.3}
                strokeWidth={2}
                animationBegin={0}
                animationDuration={800}
                animationEasing="ease-out"
              />
              {showComparison && (
                <Radar
                  name="ISTJ"
                  dataKey="ISTJ"
                  stroke={istjProfile.color}
                  fill={istjProfile.color}
                  fillOpacity={0.3}
                  strokeWidth={2}
                  animationBegin={200}
                  animationDuration={800}
                  animationEasing="ease-out"
                />
              )}
              <Legend
                wrapperStyle={{
                  paddingTop: isMobile ? "5px" : "10px",
                  fontSize: isMobile ? "10px" : "12px",
                }}
                iconType="line"
                align="center"
                verticalAlign="bottom"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  padding: isMobile ? "6px" : "8px",
                  fontSize: isMobile ? "11px" : "12px",
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value: number) => `${value}%`}
                animationDuration={200}
                animationEasing="ease-out"
              />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </div>
  )
}
