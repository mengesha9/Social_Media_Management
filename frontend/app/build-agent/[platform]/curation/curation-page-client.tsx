"use client"

import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import GenerationCheckClient from "@/features/agent-onboarding/curation/generating/generation-check-client"
import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { AGENT_API_GENERATE_POSTS_URL, AGENT_API_GENERATE_REPLIES_URL } from "@/constants/api"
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
        const [postsResponse, repliesResponse] = await Promise.all([
          fetchWithAuthClient(AGENT_API_GENERATE_POSTS_URL, {
            method: "POST",
          }),
          fetchWithAuthClient(AGENT_API_GENERATE_REPLIES_URL, {
            method: "POST",
          }),
        ])

        if (postsResponse.ok && repliesResponse.ok) {
          const [postsData, repliesData] = await Promise.all([
            postsResponse.json(),
            repliesResponse.json(),
          ])

          setPosts(postsData.posts || [])
          setReplies(repliesData.replies || [])
        } else {
          console.error("Failed to load posts or replies")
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
