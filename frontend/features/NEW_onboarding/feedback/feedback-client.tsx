"use client"

import { UserInfoWithPostFeedbackDisplay } from "@/types/user"
import { FeedbackProvider } from "./feedback-provider"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import HoverArrow from "@/components/custom/hover-arrow"
import FeedbackMenu from "./feedback-menu"
import FeedbackFormProgress from "./feedback-form-progress"
import SignoutButton from "@/components/custom/sign-out-button"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import FeedbackContent from "./feedback-content"
import { InferSelectModel, onboardingTable } from "@squib/db"

export default function FeedbackClient({
  user,
}: {
  user: UserInfoWithPostFeedbackDisplay & {
    onboarding: InferSelectModel<typeof onboardingTable>
  }
}) {
  return (
    <FeedbackProvider user={user}>
      <div className="bg-accent-background flex min-h-screen gap-4 px-4 py-6 lg:gap-8 lg:px-8 lg:py-8">
        <div className="group sticky top-6 flex max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col gap-2 lg:top-8 lg:w-72 lg:gap-4 xl:w-82">
          <Link
            href="/"
            className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
          >
            <HoverArrow
              className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
              overrideGroupName
            />
            <SquibIcon className="w-26" />
          </Link>

          <FeedbackMenu />

          <FeedbackFormProgress />
          <div className="flex gap-2">
            <SignoutButton className="flex-grow" />
            <DarkModeToggle />
          </div>
        </div>
        <div className="bg-background flex-grow rounded-lg border px-4 py-3 lg:px-6 lg:py-5">
          <FeedbackContent />
        </div>
      </div>
    </FeedbackProvider>
  )
}
