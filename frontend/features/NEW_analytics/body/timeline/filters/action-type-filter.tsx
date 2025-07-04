import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
  XCircleIcon,
} from "lucide-react"
import React from "react"

export default function ActionTypeFilter() {
  const { filters, setFilters } = useAgentAnalytics()
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Only show...</span>
        <div className="flex flex-wrap gap-2">
          <ActionTypeToggle
            icon={<MessageSquarePlusIcon className="size-3.5" />}
            label="Posts"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                actionType: prev.actionType.includes("posts")
                  ? prev.actionType.filter((type) => type !== "posts")
                  : [...prev.actionType, "posts"],
              }))
            }}
            isActive={filters.actionType.includes("posts")}
          />
          <ActionTypeToggle
            icon={<MessagesSquareIcon className="size-3.5" />}
            label="Replies"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                actionType: prev.actionType.includes("replies")
                  ? prev.actionType.filter((type) => type !== "replies")
                  : [...prev.actionType, "replies"],
              }))
            }}
            isActive={filters.actionType.includes("replies")}
          />
          <ActionTypeToggle
            icon={<HeartIcon className="size-3.5" />}
            label="Likes"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                actionType: prev.actionType.includes("likes")
                  ? prev.actionType.filter((type) => type !== "likes")
                  : [...prev.actionType, "likes"],
              }))
            }}
            isActive={filters.actionType.includes("likes")}
          />
          <ActionTypeToggle
            icon={<RepeatIcon className="size-3.5" />}
            label="Reposts"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                actionType: prev.actionType.includes("reposts")
                  ? prev.actionType.filter((type) => type !== "reposts")
                  : [...prev.actionType, "reposts"],
              }))
            }}
            isActive={filters.actionType.includes("reposts")}
          />
          <ActionTypeToggle
            icon={<MessageSquareQuoteIcon className="size-3.5" />}
            label="Quotes"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                actionType: prev.actionType.includes("quotes")
                  ? prev.actionType.filter((type) => type !== "quotes")
                  : [...prev.actionType, "quotes"],
              }))
            }}
            isActive={filters.actionType.includes("quotes")}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">That are...</span>
        <div className="flex flex-wrap gap-2">
          <ActionTypeToggle
            icon={<ClockIcon className="size-3.5" />}
            label="Pending"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                approvalState: prev.approvalState.includes("pending")
                  ? prev.approvalState.filter((state) => state !== "pending")
                  : [...prev.approvalState, "pending"],
              }))
            }}
            isActive={filters.approvalState.includes("pending")}
          />
          <ActionTypeToggle
            icon={<CalendarIcon className="size-3.5" />}
            label="Scheduled"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                approvalState: prev.approvalState.includes("scheduled")
                  ? prev.approvalState.filter((state) => state !== "scheduled")
                  : [...prev.approvalState, "scheduled"],
              }))
            }}
            isActive={filters.approvalState.includes("scheduled")}
          />
          <ActionTypeToggle
            icon={<CheckCircleIcon className="size-3.5" />}
            label="Posted"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                approvalState: prev.approvalState.includes("approved")
                  ? prev.approvalState.filter((state) => state !== "approved")
                  : [...prev.approvalState, "approved"],
              }))
            }}
            isActive={filters.approvalState.includes("approved")}
          />
          <ActionTypeToggle
            icon={<XCircleIcon className="size-3.5" />}
            label="Rejected"
            onClick={() => {
              setFilters((prev) => ({
                ...prev,
                approvalState: prev.approvalState.includes("rejected")
                  ? prev.approvalState.filter((state) => state !== "rejected")
                  : [...prev.approvalState, "rejected"],
              }))
            }}
            isActive={filters.approvalState.includes("rejected")}
          />
        </div>
      </div>
    </>
  )
}

export const ActionTypeToggle = ({
  icon,
  label,
  onClick,
  isActive,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  isActive: boolean
}) => {
  return (
    <div
      className={`flex cursor-pointer items-center gap-2 rounded-sm border px-1.5 py-1 transition-colors duration-100 ${
        isActive
          ? "bg-primary/10 border-primary-border/50 text-foreground"
          : "hover:bg-muted bg-background-secondary"
      }`}
      onClick={onClick}
    >
      <div className="flex size-4 items-center justify-center rounded border">
        <div
          className={`bg-primary size-3 rounded border transition-all duration-100 ${
            isActive ? "scale-100" : "scale-0"
          }`}
        />
      </div>
      <span
        className={`flex items-center gap-1 text-sm transition-colors duration-100 select-none ${
          isActive
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        {icon}
        {label}
      </span>
    </div>
  )
}
