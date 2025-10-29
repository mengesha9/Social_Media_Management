"use client"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import React, { useEffect, useLayoutEffect, useRef, useMemo, useCallback, useState } from "react"
import FeedItem from "./feed-item-twitter"
import { Loader2Icon } from "lucide-react"
import ActionOverview from "./timeline-overview"
import FeedItemLinkedin from "./feed-item-linkedin"
import FeedItemReddit from "./feed-item-reddit"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import { actionsTable, InferSelectModel, type LinkedInActionData, type TwitterActionData, type RedditActionData } from "@squib/db"
import ActionsEmptyState from "./empty-state"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import CreateOneOffPost from "../../create/create-one-off-post"
import { Button } from "@/components/ui/button"
import { useKeyboardNavigation } from "@/features/NEW_analytics/hooks/useKeyboardNavigation"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationPrevious,
  PaginationNext,
  PaginationLink,
} from "@/components/ui/pagination"
import { cn } from "@/utils/ui/utils"
import DailyTopics from "../../agent-daily-config/daily-topics"
import EngagementRules from "../../agent-daily-config/engagement-rules"
import { DailyConfigProvider } from "../../agent-daily-config/daily-config-provider"

export default function AgentTimelineFeed() {
  const { actions, isLoading, user, agentData } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()

  // Find the current agent's status from the live status array
  const currentAgentStatus = agentStatus?.find((status) => status.id === agentData.id)
  const isAgentRunning = currentAgentStatus?.status === "running"

  return (
    <div className="flex flex-grow flex-col gap-4 pt-4 pb-20 md:pb-[200vh]">
      <div className="max-lg:hidden">
        <ActionOverview />
      </div>
      <DailyConfigProvider>
        <div className="px-2 md:px-4 space-y-4">
          <DailyTopics />
          <EngagementRules />
        </div>
      </DailyConfigProvider>
      <CreateOneOffPost />
      {isLoading ? (
        <div className="flex w-full flex-col items-center justify-center gap-4 py-12">
          <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
        </div>
      ) : actions.length > 0 ? (
        <ActionList />
      ) : (
        <ActionsEmptyState
          userId={user.id}
          agentId={agentData.id}
          agentName={agentData.name}
          isAgentRunning={isAgentRunning}
          agentClient={agentData.client === "twitter" ? "X" : agentData.client === "linkedin" ? "LinkedIn" : "Reddit"}
        />
      )}
    </div>
  )
}

const ActionList = () => {
  const { actions } = useAgentAnalytics()
  const [isApproveModalOpen, setIsApproveModalOpen] = useState<string | null>(null)
  const [isRejectingItem, setIsRejectingItem] = useState<string | null>(null)

  const prevCountRef = useRef(actions.length)
  const prevHeightRef = useRef(document.documentElement.scrollHeight)

  // Keyboard navigation callbacks
  const handleApprove = useCallback((action: InferSelectModel<typeof actionsTable>) => {
    setIsApproveModalOpen(action.id)
  }, [])

  const handleReject = useCallback((action: InferSelectModel<typeof actionsTable>) => {
    setIsRejectingItem(action.id)
  }, [])

  // Use keyboard navigation hook
  const { focusedIndex, registerItemRef, focusItem } = useKeyboardNavigation(
    actions,
    handleApprove,
    handleReject
  )

  useLayoutEffect(() => {
    const newCount = actions.length
    const newHeight = document.documentElement.scrollHeight
    const userScrolledDown = window.scrollY > 200

    // if items grew and user was below 100px, adjust scroll so things stay put
    if (newCount > prevCountRef.current && userScrolledDown) {
      const delta = newHeight - prevHeightRef.current
      window.scrollTo({
        top: window.scrollY + delta,
        behavior: "instant",
      })
    }


    prevCountRef.current = newCount
    prevHeightRef.current = newHeight
  }, [actions])


  return (
    <div className="flex flex-col gap-4">
      {actions.map((action, index) => {
        // Ensure action.data exists and has proper structure
        if (!action.data || typeof action.data !== 'object') {
          console.error('[AgentTimelineFeed] Invalid action data structure:', {
            actionId: action.id,
            client: action.client,
            type: action.type,
            status: action.status,
            dataPresent: !!action.data,
            dataType: typeof action.data,
            dataKeys: action.data ? Object.keys(action.data) : [],
          })
          return null
        }
        
        return action.client === "twitter" ? (
          <FeedItem
            key={action.id}
            action={
              action as InferSelectModel<typeof actionsTable> & {
                data: TwitterActionData
                isNew?: boolean
              }
            }
            isFocused={focusedIndex === index}
            registerRef={(actionId, element) => registerItemRef(actionId, element)}
            isApproveModalOpen={isApproveModalOpen === action.id}
            setIsApproveModalOpen={setIsApproveModalOpen}
            isRejecting={isRejectingItem === action.id}
            setIsRejecting={setIsRejectingItem}
          />
        ) : action.client === "linkedin" ? (
          <FeedItemLinkedin
            key={action.id}
            action={
              action as InferSelectModel<typeof actionsTable> & {
                data: LinkedInActionData
                isNew?: boolean
              }
            }
            isFocused={focusedIndex === index}
            registerRef={(actionId, element) => registerItemRef(actionId, element)}
            isApproveModalOpen={isApproveModalOpen === action.id}
            setIsApproveModalOpen={setIsApproveModalOpen}
            isRejecting={isRejectingItem === action.id}
            setIsRejecting={setIsRejectingItem}
          />
        ) : (
          <FeedItemReddit
            key={action.id}
            action={
              action as InferSelectModel<typeof actionsTable> & {
                data: RedditActionData
                isNew?: boolean
              }
            }
            isFocused={focusedIndex === index}
            registerRef={(actionId, element) => registerItemRef(actionId, element)}
            isApproveModalOpen={isApproveModalOpen === action.id}
            setIsApproveModalOpen={setIsApproveModalOpen}
            isRejecting={isRejectingItem === action.id}
            setIsRejecting={setIsRejectingItem}
          />
        )
      })}
      <ActionListPagination />
    </div>
  )
}

const ActionListPagination = () => {
  const { actionData, page, setPage, limit, setVisiblePages } = useAgentAnalytics();
  const countWithFilters = actionData.countWithFilters ?? 0;
  const pageCount = Math.ceil(countWithFilters / limit);

  if (pageCount <= 1) return null;

  const getPageNumbers = () => {
    if (pageCount <= 5) {
      return [...Array(pageCount)].map((_, i) => i);
    }
    const pages: (number | string)[] = [];

    pages.push(0);

    if (page > 2) {
      pages.push("start-ellipsis");
    }

    for (let i = Math.max(1, page - 1); i <= Math.min(pageCount - 2, page + 1); i++) {
      if (i !== 0 && i !== pageCount - 1) {
        pages.push(i);
      }
    }

    if (page < pageCount - 3) {
      pages.push("end-ellipsis");
    }

    if (pageCount > 1) {
      pages.push(pageCount - 1);
    }

    return pages;
  };

  const pageNumbers = getPageNumbers();
  const visiblePages = useMemo(() => 
    pageNumbers.filter((p): p is number => typeof p === "number"),
    [page, pageCount]
  )

  useEffect(() => {
    setVisiblePages(visiblePages);
  }, [visiblePages, setVisiblePages]);

  return (
    <div className="flex justify-center">
      <Pagination>
        <PaginationContent>
          <PaginationItem className={cn(page === 0 && "pointer-events-none opacity-50")}>
            <PaginationPrevious
              onClick={() => setPage(Math.max(0, page - 1))}
            />
          </PaginationItem>
          {pageNumbers.map((p, i) => (
            <PaginationItem key={i}>
              {typeof p === "number" ? (
                <PaginationLink
                  isActive={p === page}
                  onClick={() => {
                    setPage(p)
                    window.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    })
                  }}
                >
                  {p + 1}
                </PaginationLink>
              ) : (
                <span className="px-2">…</span>
              )}
            </PaginationItem>
          ))}
          <PaginationItem className={cn(page === pageCount - 1 && "pointer-events-none opacity-50")}>
            <PaginationNext
              onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}