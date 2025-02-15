const AgentTimelineLoadingSkeleton = () => {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="h-7 w-24 bg-gray-200 rounded-md animate-pulse" />
            <div className="h-0.5 rounded-full bg-border w-full" />
          </div>
          {/* Post skeleton */}
          <div className="flex gap-2">
            <div className="flex flex-col gap-2 flex-shrink-0 items-center">
              <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
              <div className="h-1/2 w-0.5 bg-border rounded-full" />
            </div>
            <div className="flex flex-col gap-2 w-full">
              <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
              <div className="w-48 h-5 bg-gray-200 rounded animate-pulse" />
              <div className="w-full h-20 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
              <div className="flex gap-2">
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          </div>
          {/* Reply request skeleton */}
          <div className="flex gap-2">
            <div className="flex flex-col gap-2 flex-shrink-0 items-center">
              <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
              <div className="h-1/2 w-0.5 bg-border rounded-full" />
            </div>
            <div className="flex flex-col gap-2 w-full">
              <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
              <div className="w-56 h-5 bg-gray-200 rounded animate-pulse" />
              <div className="w-full h-16 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
              <div className="flex gap-2">
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          </div>
          {/* Reaction skeleton */}
          <div className="flex gap-2">
            <div className="flex flex-col gap-2 flex-shrink-0 items-center">
              <div className="w-14 h-14 rounded-full bg-gray-200 animate-pulse" />
              <div className="h-1/2 w-0.5 bg-border rounded-full" />
            </div>
            <div className="flex flex-col gap-2 w-full">
              <div className="w-20 h-4 bg-gray-200 rounded animate-pulse" />
              <div className="w-64 h-5 bg-gray-200 rounded animate-pulse" />
              <div className="w-full h-12 bg-gray-200 rounded-tl-none rounded-xl animate-pulse" />
              <div className="flex gap-2">
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
                <div className="w-20 h-9 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }
  
export default AgentTimelineLoadingSkeleton
