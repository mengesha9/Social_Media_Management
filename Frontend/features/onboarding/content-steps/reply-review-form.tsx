import { Button } from "@/components/ui/button"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { ReplyTempActionInfo } from "@/types/onboarding"

export function ReplyReviewForm() {
  const { curationContent } = useOnboarding()

  return (
    <div className="flex h-fit w-full flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        {curationContent.replies.map((item) => (
          <ReplyReviewCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function ReplyReviewCard({ item }: { item: ReplyTempActionInfo }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> wants to reply to
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">@{item.data.tweet.username}</p>
          <p className="text-sm text-gray-800">{item.data.tweet.text}</p>
        </div>
        <span className="text-sm text-gray-700">with</span>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-800">{item.data.replyContent}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm">
          Approve
        </Button>
        <Button variant="destructive" size="sm">
          Reject
        </Button>
      </div>
    </div>
  )
}
