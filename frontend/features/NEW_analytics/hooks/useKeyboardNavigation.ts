import { InferSelectModel, actionsTable } from "@squib/db"
import { useCallback, useEffect, useRef, useState } from "react"

export function useKeyboardNavigation(
  actions: InferSelectModel<typeof actionsTable>[],
  onApprove: (action: InferSelectModel<typeof actionsTable>) => void,
  onReject: (action: InferSelectModel<typeof actionsTable>) => void,
) {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  // Register item refs
  const registerItemRef = useCallback((actionId: string, element: HTMLDivElement | null) => {
    if (element) {
      itemRefs.current.set(actionId, element)
    } else {
      itemRefs.current.delete(actionId)
    }
  }, [])

  // Focus on an item by index
  const focusItem = useCallback(
    (index: number) => {
      if (index >= 0 && index < actions.length) {
        const action = actions[index]
        const element = itemRefs.current.get(action.id)
        // Ensure element exists and is still connected to the DOM
        if (element && element.isConnected && document.contains(element)) {
          try {
            element.focus()
            setFocusedIndex(index)
            element.scrollIntoView({
              behavior: "smooth",
              block: "center",
            })
          } catch (error) {
            console.debug("Failed to focus element:", error)
          }
        }
      }
    },
    [actions],
  )

  // Move focus to next item
  const focusNext = useCallback(() => {
    const currentIndex = focusedIndex ?? -1
    const nextIndex = Math.min(currentIndex + 1, actions.length - 1)
    focusItem(nextIndex)
  }, [focusedIndex, actions.length, focusItem])

  // Move focus to previous item
  const focusPrevious = useCallback(() => {
    const currentIndex = focusedIndex ?? 0
    const prevIndex = Math.max(currentIndex - 1, 0)
    focusItem(prevIndex)
  }, [focusedIndex, focusItem])

  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if we're in an input field (don't hijack typing)
      const target = e.target as HTMLElement
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.contentEditable === "true"
      ) {
        return
      }

      // Tab navigation
      if (e.key === "Tab") {
        e.preventDefault()
        if (e.shiftKey) {
          focusPrevious()
        } else {
          // If nothing is focused yet, focus the first item
          if (focusedIndex === null) {
            focusItem(0)
          } else {
            focusNext()
          }
        }
        return
      }

      // Only process shortcuts if an item is focused
      if (focusedIndex === null || focusedIndex < 0 || focusedIndex >= actions.length) {
        return
      }

      const currentAction = actions[focusedIndex]

      // Only allow approve/reject for pending actions
      if (currentAction.status !== "pending") {
        return
      }

      // A key for approve
      if (e.key === "a" || e.key === "A") {
        e.preventDefault()
        onApprove(currentAction)
        return
      }

      // R key for reject
      if (e.key === "r" || e.key === "R") {
        e.preventDefault()
        onReject(currentAction)
        return
      }

      // Enter key for approve (alternative)
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault()
        onApprove(currentAction)
        return
      }

      // Delete/Backspace for reject (alternative)
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault()
        onReject(currentAction)
        return
      }

      // Arrow key navigation (alternative to Tab)
      if (e.key === "ArrowDown") {
        e.preventDefault()
        focusNext()
        return
      }

      if (e.key === "ArrowUp") {
        e.preventDefault()
        focusPrevious()
        return
      }

      // Escape to clear focus
      if (e.key === "Escape") {
        setFocusedIndex(null)
        const activeElement = document.activeElement as HTMLElement
        activeElement?.blur()
        return
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [focusedIndex, actions, focusItem, focusNext, focusPrevious, onApprove, onReject])

  return {
    focusedIndex,
    registerItemRef,
    focusItem,
  }
}
