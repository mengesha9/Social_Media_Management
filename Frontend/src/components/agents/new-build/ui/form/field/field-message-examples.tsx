"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TrashIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline"

import { FormControl, FormItem, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export type MessageExample = {
  user: string
  content: string
}

type MessageExamplesFieldProps = {
  label: string
  description?: string
  onChange: (value: MessageExample[]) => void
  values: MessageExample[]
  required?: boolean
  labelNote?: string
  maxItems?: number
  agentName?: string
}

export default function FieldMessageExamples({
  label,
  description,
  onChange,
  values = [],
  required = false,
  labelNote = "",
  maxItems,
  agentName = "",
}: MessageExamplesFieldProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 2

  const startIndex = currentPage * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, values.length)
  const currentItems = values.slice(startIndex, endIndex)

  useEffect(() => {
    if (currentPage > 0 && values.length <= currentPage * itemsPerPage) {
      setCurrentPage(currentPage - 1)
    }
  }, [values, currentPage])

  useEffect(() => {
    console.log("values:", values)
  }, [values])

  const handleAdd = () => {
    if (maxItems && values.length >= maxItems - 1) return

    const newValues = [
      ...values,
      { user: "Community Member", content: "" },
      { user: agentName || "", content: "" },
    ]

    onChange(newValues)

    if (values.length % itemsPerPage === 0 && values.length > 0) {
      setTimeout(() => {
        setCurrentPage(Math.floor(newValues.length / itemsPerPage) - 1)
      }, 0)
    }
  }

  const handleRemove = (index: number) => {
    const newValues = [...values]

    const absoluteIndex = startIndex + index

    const userOptions = [
      "Community Member",
      "Investor",
      "Industry Peer",
      "New Founder",
      "Friend",
      "Customer",
      "Competitor",
      "Celebrity",
    ]

    const isUserMessage = userOptions.includes(newValues[absoluteIndex].user)

    if (isUserMessage) {
      if (absoluteIndex + 1 < newValues.length) {
        newValues.splice(absoluteIndex, 2)
      } else {
        newValues.splice(absoluteIndex, 1)
      }
    } else {
      if (absoluteIndex > 0) {
        newValues.splice(absoluteIndex - 1, 2)
      } else {
        newValues.splice(absoluteIndex, 1)
      }
    }

    onChange(newValues)
  }

  const handleUpdateUser = (index: number, user: string) => {
    const newValues = [...values]
    const selectedUser =
      user || (index % 2 === 0 ? "Community Member" : agentName || "")
    newValues[startIndex + index] = {
      ...newValues[startIndex + index],
      user: selectedUser,
    }
    onChange(newValues)
  }

  const handleUpdateContent = (index: number, content: string) => {
    const newValues = [...values]
    const currentItem = newValues[startIndex + index]
    if (!currentItem.user) {
      if ((startIndex + index) % 2 === 0) {
        currentItem.user = "Community Member"
      } else {
        currentItem.user = agentName || "itzsuds"
      }
    }
    newValues[startIndex + index] = {
      ...currentItem,
      content,
    }
    onChange(newValues)
  }

  const handlePreviousPage = () => {
    setCurrentPage(Math.max(0, currentPage - 1))
  }

  const handleNextPage = () => {
    setCurrentPage(
      Math.min(Math.ceil(values.length / itemsPerPage) - 1, currentPage + 1)
    )
  }

  const userOptions = [
    "Community Member",
    "Investor",
    "Industry Peer",
    "New Founder",
    "Friend",
    "Customer",
    "Competitor",
    "Celebrity",
  ]

  const EmptyState = () => (
    <Card className="border-dashed border-2 bg-muted/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Message Examples</CardTitle>
        <CardDescription>
          Create conversation examples to define your agent{"\u2019"}s voice and
          personality
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center py-6 gap-4">
          <ChatBubbleLeftRightIcon className="h-12 w-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground text-center max-w-xs">
            Add message examples to show how your agent should respond to
            different types of questions.
            <br />
            <br />
            Each example will include a message from someone (like a community
            member) and your agent{"\u2019"}s response.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAdd}
            disabled={maxItems ? values.length >= maxItems : false}
          >
            <PlusIcon className="mr-2 h-4 w-4" />
            Add Conversation Example
          </Button>
        </div>
      </CardContent>
    </Card>
  )

  return (
    <FormItem>
      <FieldLabel
        label={label}
        description={description}
        required={required}
        labelNote={labelNote}
      />
      <FormControl>
        <div className="flex flex-col gap-4">
          {values.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {currentItems.map((item, index) => {
                const isAgentResponse =
                  item.user === agentName ||
                  (item.user && !userOptions.includes(item.user))

                const isFirstInPair = index % 2 === 0

                return (
                  <div key={startIndex + index} className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      {isAgentResponse ? (
                        <div className="flex items-center gap-2 w-[200px]">
                          <span className="text-sm font-medium">
                            {agentName}
                          </span>
                        </div>
                      ) : (
                        <Select
                          value={item.user}
                          onValueChange={(value) =>
                            handleUpdateUser(index, value)
                          }
                        >
                          <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Select user type" />
                          </SelectTrigger>
                          <SelectContent>
                            {userOptions.map((option) => (
                              <SelectItem key={option} value={option}>
                                {option}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      {isFirstInPair && (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => handleRemove(index)}
                          title="Remove this conversation"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <Input
                      placeholder={
                        isAgentResponse
                          ? "Your agent{'\u2019'}s response..."
                          : "Message from user..."
                      }
                      value={item.content}
                      onChange={(e) =>
                        handleUpdateContent(index, e.target.value)
                      }
                      className={cn(
                        "w-full",
                        isAgentResponse ? "bg-primary/5" : ""
                      )}
                    />
                  </div>
                )
              })}
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAdd}
                  disabled={maxItems ? values.length >= maxItems - 1 : false}
                >
                  <PlusIcon className="mr-2 h-4 w-4" />
                  Add Conversation Example
                </Button>
                {values.length > itemsPerPage && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handlePreviousPage}
                      disabled={currentPage === 0}
                    >
                      <ChevronLeftIcon className="h-4 w-4" />
                    </Button>
                    <span className="text-sm">
                      {currentPage + 1} /{" "}
                      {Math.ceil(values.length / itemsPerPage)}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleNextPage}
                      disabled={
                        currentPage ===
                        Math.ceil(values.length / itemsPerPage) - 1
                      }
                    >
                      <ChevronRightIcon className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </FormControl>
      <FormMessage />
    </FormItem>
  )
}
