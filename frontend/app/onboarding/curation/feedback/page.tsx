import FeedbackClient from "@/features/NEW_onboarding/feedback/feedback-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React from "react"

export default async function page() {
  const { data: user, error } = await getUserInfo({
    withPostFeedbackDisplay: true,
    withOnboarding: true,
  })
  if (error || !user) {
    notFound()
  }

  return <FeedbackClient user={user} />
}
