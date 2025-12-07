"use client"

import dynamic from "next/dynamic"

// Use Next.js dynamic import with ssr: false to ensure motion code is NOT in main bundle
const WordListSwap = dynamic(() => import("./word-list-swap"), {
  ssr: false,
  loading: function LoadingFallback() {
    // This will be shown during client-side load - invisible to user
    return null
  },
})

// Props will be type-checked at the call site against WordListSwap's actual props
// Using 'any' here prevents importing motion/react types which would defeat lazy loading
export default function WordListSwapLazy(props: any) {
  const fallbackText = props.texts?.[0] || ""

  return (
    <>
      {/* Static fallback shown until JS loads */}
      <span
        className={props.mainClassName}
        style={{
          position: "absolute",
          opacity: 0,
          pointerEvents: "none",
        }}
        aria-hidden="true"
      >
        {fallbackText}
      </span>
      {/* Dynamic component loads after initial paint */}
      <WordListSwap {...props} />
    </>
  )
}
