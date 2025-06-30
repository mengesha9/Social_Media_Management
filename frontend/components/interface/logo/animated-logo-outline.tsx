import styles from "@/styles/animated-logo.module.css"
import React from "react"

export default function AnimatedLogoOutline({
  className,
  strokeWidth = "20px",
}: {
  className?: string
  strokeWidth?: string
}) {
  return (
    <svg
      className={`${className} animate-fade-in`}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 400 400"
    >
      <path
        className="stroke-muted-foreground/25"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M191.86,226.9c-2.05-3.08-26.52-38.77-64.18-37.62-40.2,1.23-65.16,43.51-70.82,75.24-5.91,33.19,6.98,67.85,30.98,88.52,41.45,35.69,111.18,25.45,150.49-13.28,31.81-31.34,42.46-80.12,28.77-126.14,0,0-49.33-152.31-33.52-175.74,6.96-12.37,22.45-19.01,39.36-5.12,11.86,10.46,5.22,37.01-23.55,70.21l-118.4,118.4s-34.3,29.88-22.13,66.39"
      />
      <circle
        className="fill-muted-foreground/25"
        fill="currentColor"
        cx="325.75"
        cy="298.83"
        r={parseFloat(strokeWidth.replace("px", "")) * 0.75}
      />

      <path
        className={`${styles.lineDraw} stroke-primary`}
        strokeDasharray="1135.85px"
        // strokeDashoffset="1135.85px"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M191.86,226.9c-2.05-3.08-26.52-38.77-64.18-37.62-40.2,1.23-65.16,43.51-70.82,75.24-5.91,33.19,6.98,67.85,30.98,88.52,41.45,35.69,111.18,25.45,150.49-13.28,31.81-31.34,42.46-80.12,28.77-126.14,0,0-49.33-152.31-33.52-175.74,6.96-12.37,22.45-19.01,39.36-5.12,11.86,10.46,5.22,37.01-23.55,70.21l-118.4,118.4s-34.3,29.88-22.13,66.39"
      />
      <circle
        className={`${styles.dot} fill-primary`}
        fill="currentColor"
        cx="325.75"
        cy="298.83"
        r={parseFloat(strokeWidth.replace("px", "")) * 0.75}
        style={
          {
            "--dot-radius": `${parseFloat(strokeWidth.replace("px", "")) * 0.75}px`,
          } as React.CSSProperties
        }
      />
    </svg>
  )
}
