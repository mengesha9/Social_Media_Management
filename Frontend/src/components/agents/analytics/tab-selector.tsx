import { useRef } from "react"

import { useEffect } from "react"

const TabSelector = ({
  selectedTab,
  setSelectedTab,
  permissionNumber,
  repliesNumber,
}: {
  selectedTab: string
  setSelectedTab: (tab: string) => void
  permissionNumber: number
  repliesNumber: number
}) => {
  const sliderRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!sliderRef.current || !containerRef.current) return

    const selectedTab = containerRef.current.querySelector(
      '[data-tab-selected="true"]'
    ) as HTMLButtonElement
    if (!selectedTab) return

    const selectedTabRect = selectedTab.getBoundingClientRect()
    sliderRef.current.style.left = `${selectedTab.offsetLeft}px`
    sliderRef.current.style.width = `${selectedTab.clientWidth}px`
  }, [selectedTab])

  return (
    <div className="flex -mt-2 items-center relative" ref={containerRef}>
      <button
        data-tab-selected={selectedTab === "all"}
        className={` px-4 py-2 font-medium transition-colors duration-100 ${selectedTab === "all" ? "text-[#6941C6]" : "text-gray-500 hover:text-black"}`}
        onClick={() => setSelectedTab("all")}
      >
        All
      </button>
      <button
        data-tab-selected={selectedTab === "permission"}
        className={` px-4 py-2 font-medium transition-colors duration-100 flex items-center gap-2 ${selectedTab === "permission" ? "text-[#6941C6]" : "text-gray-500 hover:text-black"}`}
        onClick={() => setSelectedTab("permission")}
      >
        Permission
        {permissionNumber > 0 && (
          <span className="border rounded-full px-1.5 py-0.5 text-xs text-muted-foreground bg-gray-50">
            {permissionNumber}
          </span>
        )}
      </button>
      <button
        data-tab-selected={selectedTab === "replies"}
        className={` px-4 py-2 font-medium transition-colors duration-100 flex items-center gap-2 ${selectedTab === "replies" ? "text-[#6941C6]" : "text-gray-500 hover:text-black"}`}
        onClick={() => setSelectedTab("replies")}
      >
        Replies
        {repliesNumber > 0 && (
          <span className="border rounded-full px-1.5 py-0.5 text-xs text-muted-foreground bg-gray-50">
            {repliesNumber}
          </span>
        )}
      </button>
      <div
        ref={sliderRef}
        className="bg-[#6941C6] h-0.5 absolute -bottom-px transition-all duration-200"
      />
    </div>
  )
}

export default TabSelector
