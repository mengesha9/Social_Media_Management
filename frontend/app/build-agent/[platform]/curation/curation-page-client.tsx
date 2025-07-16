"use client"

import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import GenerationCheckClient from "@/features/agent-onboarding/curation/generating/generation-check-client"
import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { fetchGeneratedPosts } from "@/actions/onboarding/fetchGeneratedPosts"
import {
  GeneratedPosts,
  GeneratedReplies,
} from "@/features/agent-onboarding/curation/curation-client"

interface CurationPageClientProps {
  user: UserInfoWithOnboarding
  platform: "twitter" | "linkedin"
}

export default function CurationPageClient({ user, platform }: CurationPageClientProps) {
  const router = useRouter()
  const [posts, setPosts] = useState<GeneratedPosts[] | null>(null)
  const [replies, setReplies] = useState<GeneratedReplies[] | null>(null)
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)

  // Move useEffect to top before any conditional logic
  useEffect(() => {
    // Only run if generation is completed
    if (user.onboarding.generationStatus !== "completed") {
      return
    }

    const loadPostsAndReplies = async () => {
      if (posts && replies) return // Already loaded

      setIsLoadingPosts(true)
      try {
        const [postsResult, repliesResult] = await Promise.all([
          fetchGeneratedPosts("post"),
          fetchGeneratedPosts("reply"),
        ])

        if (!postsResult.error && !repliesResult.error) {
          // Transform the data structure to match expected format
          const transformedPosts = Object.values(postsResult.data || {})
            .flat()
            .map((item) => ({
              id: item.id,
              adjectiveExamples: item.style.post,
              selectedAdjective: item.adjective,
              topic: item.topic,
              post: item.post,
              thought: item.thought,
              type: "post" as const,
              feedback: item.feedback,
              approved: item.approved,
            }))

          const transformedReplies = Object.values(repliesResult.data || {})
            .flat()
            .map((item) => ({
              id: item.id,
              adjectiveExamples: item.style.post,
              selectedAdjective: item.adjective,
              topic: item.topic,
              replyingTo: item.replyingTo || "",
              post: item.post,
              thought: item.thought,
              type: "reply" as const,
              feedback: item.feedback,
              approved: item.approved,
            }))

          setPosts([transformedPosts])
          setReplies([transformedReplies])
        } else {
          console.error("Failed to load posts or replies", postsResult.error, repliesResult.error)
          setPosts([])
          setReplies([])
        }
      } catch (error) {
        console.error("Error loading posts and replies:", error)
        setPosts([])
        setReplies([])
      } finally {
        setIsLoadingPosts(false)
      }
    }

    loadPostsAndReplies()
  }, [posts, replies, user.onboarding.generationStatus])

  // If generation is not completed, show the generation check
  if (user.onboarding.generationStatus !== "completed") {
    return <GenerationCheckClient user={user} platform={platform} />
  }

  // Show loading state while posts are being fetched
  if (isLoadingPosts || posts === null || replies === null) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900"></div>
          <p className="text-muted-foreground">Loading your content...</p>
        </div>
      </div>
    )
  }

  return <CurationClient posts={posts} replies={replies} />
}
