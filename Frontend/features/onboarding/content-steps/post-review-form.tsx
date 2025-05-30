import { Button } from "@/components/ui/button"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { PostTempActionInfo } from "@/types/onboarding"

export function PostReviewForm() {
  const { curationContent } = useOnboarding()

  return (
    <div className="flex h-fit flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        {curationContent.posts.map((item) => (
          <PostReviewCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

function PostReviewCard({ item }: { item: PostTempActionInfo }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2">
        <h4 className="text-sm">
          <span className="font-medium">Agent</span> wants to post
        </h4>
        <div className="flex flex-col gap-2 rounded-md border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm text-gray-700">{item.data.postContent}</p>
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
