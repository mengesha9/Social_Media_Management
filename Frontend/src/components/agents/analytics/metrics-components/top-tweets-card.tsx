import React from "react"

export default function TopTweetsCard({ topTweets }: { topTweets: string[] }) {
  return (
    <div className="col-span-2 bg-gray-50 border border-gray-200 rounded-lg">
      <h3 className="font-medium px-4 py-2">Top Tweets</h3>
      <div className="bg-background relative h-40 rounded-lg border-t border-gray-200">
        {topTweets.map((tweet) => (
          <div key={tweet}>{tweet}</div>
        ))}
      </div>
    </div>
  )
}
