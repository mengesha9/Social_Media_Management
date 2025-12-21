import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { trpc } from "@/lib/trpc/react"
import { toast } from "@/utils/toast"
import { actionsTable, InferSelectModel } from "@squib/db"
import { AlertCircle, RefreshCw, X } from "lucide-react"
import { useState } from "react"

export function FeedItemFailed({ action }: { action: InferSelectModel<typeof actionsTable> }) {
  const { setActions } = useAgentAnalytics()
  const [isRetrying, setIsRetrying] = useState(false)
  const [isDismissing, setIsDismissing] = useState(false)

  const approveMutation = trpc.actions.approve.useMutation()

  const errorMessage =
    (action.data as any)?.errorMessage ||
    (action.data as any)?.error ||
    "This action failed to execute."

  const handleDismiss = async () => {
    setIsDismissing(true)
    setActions((prev) => prev.filter((a) => a.id !== action.id))
    toast({
      title: "Action Dismissed",
      description: "The failed action has been removed.",
    })
    setIsDismissing(false)
  }

  const handleRetry = async () => {
    setIsRetrying(true)

    try {
      await approveMutation.mutateAsync({
        id: action.id,
        time: "instant",
      })

      setActions((prev) =>
        prev.map((a) => (a.id === action.id ? { ...a, status: "pending" as const } : a)),
      )

      toast({
        title: "Retrying",
        description: "The action is being retried.",
      })
    } catch (error) {
      toast({
        title: "Retry Failed",
        description: error instanceof Error ? error.message : "Failed to retry action",
        variant: "destructive",
      })
    } finally {
      setIsRetrying(false)
    }
  }

  return (
    <div className="border-destructive/30 bg-destructive/10 space-y-3 rounded-md border p-4">
      <div className="flex items-start gap-2">
        <AlertCircle className="text-destructive mt-0.5 h-4 w-4 flex-shrink-0" />
        <div className="flex-grow">
          <p className="text-destructive mb-1 text-xs font-medium">Action Failed</p>
          <p className="text-destructive/80 text-xs">{errorMessage}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
          className="hover:bg-destructive/20 -mt-1 h-6 w-6 p-0"
          title="Dismiss this action"
          disabled={isDismissing}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={handleDismiss} className="hover:bg-muted">
          Dismiss
        </Button>
        <Button
          variant="outline"
          className="border-destructive/30 hover:bg-destructive/20"
          size="sm"
          onClick={handleRetry}
          loading={isRetrying}
        >
          <RefreshCw className="mr-1 h-3 w-3" />
          Retry
        </Button>
      </div>
    </div>
  )
}
