import React from "react"

import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import { CheckCircleIcon } from "@heroicons/react/24/outline"
import { Progress } from "@/components/ui/progress"
import { buttonVariants } from "@/components/ui/button"
import { getUserOnboardSteps } from "@/lib/database/user/getUserOnboardSteps"
import { CircleIcon } from "lucide-react"
import Link from "next/link"

const ProfileCompletion = async () => {
  const userOnboardProgress = await getUserOnboardSteps()
  if (!userOnboardProgress) {
    return null
  }

  const percentage = ((userOnboardProgress - 1) / 4) * 100

  return (
    <Card type="default" className="pb-4">
      <StandardHeader
        title="Build your first AI"
        className="justify-between items-center"
        size="xs"
      >
        <span className="text-xs text-gray-500">
          {userOnboardProgress - 1}/4 completed
        </span>
      </StandardHeader>
      <div className="flex flex-row items-center gap-4">
        <Progress value={percentage} className="h-[7px]" />
        <span className="text-xs text-gray-700 font-medium">{percentage}%</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center gap-2">
          <CheckCircleIcon
            className={`w-5 h-5 ${
              userOnboardProgress > 1 ? "text-gray-300" : "text-gray-500"
            } stroke-[1.75]`}
          />
          <span
            className={`text-sm ${
              userOnboardProgress > 1 ? "text-gray-300" : "text-gray-500"
            }`}
          >
            Complete your profile
          </span>
        </div>
        <div className="flex flex-row items-center gap-2">
          {userOnboardProgress > 2 ? (
            <CheckCircleIcon
              className={`w-5 h-5 text-gray-300 stroke-[1.75]`}
            />
          ) : (
            <CircleIcon className="w-5 h-5 text-gray-500" />
          )}
          <span
            className={`text-sm ${
              userOnboardProgress > 2 ? "text-gray-300" : "text-gray-500"
            }`}
          >
            Clone or build from scratch
          </span>
        </div>
        <div className="flex flex-row items-center gap-2">
          {userOnboardProgress > 3 ? (
            <CheckCircleIcon
              className={`w-5 h-5 text-gray-300 stroke-[1.75]`}
            />
          ) : (
            <CircleIcon className="w-5 h-5 text-gray-500" />
          )}
          <span
            className={`text-sm ${
              userOnboardProgress > 3 ? "text-gray-300" : "text-gray-500"
            }`}
          >
            Deploy AI agent
          </span>
        </div>
        <div className="flex flex-row items-center gap-2">
          {userOnboardProgress > 4 ? (
            <CheckCircleIcon
              className={`w-5 h-5 text-gray-300 stroke-[1.75]`}
            />
          ) : (
            <CircleIcon className="w-5 h-5 text-gray-500" />
          )}
          <span
            className={`text-sm ${
              userOnboardProgress > 4 ? "text-gray-300" : "text-gray-500"
            }`}
          >
            Monitor performance
          </span>
        </div>
      </div>
      {/* {userOnboardProgress === 2 && (
        <Link
          className={buttonVariants({ variant: "outline" })}
          href="/dashboard/templates"
        >
          See templates
        </Link>
      )} */}
      {userOnboardProgress === 3 && (
        <Link
          className={buttonVariants({ variant: "outline" })}
          href="/dashboard/ai-agents"
        >
          Build agent
        </Link>
      )}
      {userOnboardProgress === 4 && (
        <Link
          className={buttonVariants({ variant: "outline" })}
          href="/dashboard/agents"
        >
          See agents
        </Link>
      )}
    </Card>
  )
}

export default ProfileCompletion
