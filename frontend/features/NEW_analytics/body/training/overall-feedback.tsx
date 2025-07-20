"use client"
import { Button } from "@/components/ui/button"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useAgentAnalytics } from "../../analytics-provider"
import { submitOverallFeedback } from "@/mutations/training/submitOverallFeedback"
import { toast } from "@/utils/toast"
import React, { useState } from "react"

export default function OverallFeedback() {
  const { agentData } = useAgentAnalytics()
  const [feedback, setFeedback] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    if (feedback.length < 10) {
      setError("Feedback must be at least 10 characters")
      return
    }
    setIsLoading(true)
    const { error } = await submitOverallFeedback(feedback, agentData.id)
    if (error) {
      toast({
        title: "Error",
        description: "Error submitting feedback",
        variant: "destructive",
      })
    }
    setIsLoading(false)
  }
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-muted-foreground font-medium">
          Provide feedback to your agent
        </span>
        <TextareaWithLimit
          maxLength={5000}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
        {error && <p className="text-destructive text-sm">{error}</p>}
      </label>
      <div className="flex items-center gap-2">
        <Button onClick={handleSubmit} size="sm" loading={isLoading}>
          {isLoading ? "Submitting..." : "Submit"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setFeedback("")}>
          Clear
        </Button>
      </div>
    </div>
  )
}
