import React from "react"

export default function AnimatedHamburger({
  isOpen,
  className,
}: {
  isOpen: boolean
  className: string
}) {
  // Common path properties
  const pathProps = {
    strokeWidth: "2",
    strokeLinecap: "round",
    stroke: "currentColor",
    // Define all lines centered initially for easier rotation/translation
    d: "M2 12L22 12",
  } as const

  // Base transition classes
  const baseTransition = "transition-all origin-center"
  const durationOpen = "duration-400"
  const durationClosed = "duration-250"

  return (
    // Apply className to the SVG directly
    <svg viewBox="0 0 24 24" className={className}>
      {/* Top line: Translates down and rotates 45deg when open */}
      <path
        {...pathProps}
        className={`${baseTransition} ${
          isOpen
            ? `rotate-45 ${durationOpen}`
            : `-translate-y-1.75 ${durationClosed}` // Translate up from center
        }`}
      />
      {/* Middle line: Fades out when open */}
      <path
        {...pathProps}
        className={`transition-all ${
          isOpen
            ? `opacity-0 ${durationOpen} scale-x-0`
            : `scale-x-100 opacity-100 ${durationClosed}`
        }`}
        // No transform needed for the middle line itself
      />
      {/* Bottom line: Translates up and rotates -45deg when open */}
      <path
        {...pathProps}
        className={`${baseTransition} ${
          isOpen
            ? `-rotate-45 ${durationOpen} `
            : `translate-y-1.75 ${durationClosed}` // Translate down from center
        }`}
      />
    </svg>
  )
}
